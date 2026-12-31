"""CLI: Generate expressive character voice audio from a dialogue JSON script."""

from __future__ import annotations

import argparse
import os
import sys
from pathlib import Path

AUDIO_ENGINE_ROOT = Path(__file__).resolve().parents[1]
if str(AUDIO_ENGINE_ROOT) not in sys.path:
    sys.path.insert(0, str(AUDIO_ENGINE_ROOT))

from voice_engine.audio_mixer import AudioMixer, MixTrackItem
from voice_engine.audio_quality import AudioQualityChecker
from voice_engine.character_registry import CharacterRegistry
from voice_engine.config_manager import UsageGuard, find_project_root, load_voice_config
from voice_engine.dialogue_manager import DialogueManager
from voice_engine.provider_factory import ProviderFactory


def main() -> int:
    parser = argparse.ArgumentParser(description="Generate character voice acting audio from dialogue JSON.")
    parser.add_argument(
        "--input",
        default="production/audio_tests/sample_dialogue.json",
        help="Path to dialogue JSON file.",
    )
    parser.add_argument("--provider", default=None, help="TTS provider override (default: elevenlabs).")
    parser.add_argument("--turn", default=None, help="Regenerate only a specific turn_id.")
    parser.add_argument("--dry-run", action="store_true", help="Validate and preview directions without calling any API.")
    parser.add_argument("--no-cache", action="store_true", help="Ignore cached turn audio and force regeneration.")
    parser.add_argument("--no-qc", action="store_true", help="Skip automated audio quality control after generation.")
    parser.add_argument("--mix", action="store_true", help="Concatenate generated turns into a scene master WAV.")
    parser.add_argument("--model", default=None, help="ElevenLabs model; wins over .env.")
    parser.add_argument("--profiles-dir", default=None, help="Character profile folder override.")
    parser.add_argument("--output-dir", default=None, help="Write turn audio directly into this folder.")
    args = parser.parse_args()

    root = find_project_root()
    config = load_voice_config(root)
    paths = config.get("paths", {})

    input_path = Path(args.input)
    if not input_path.is_absolute():
        input_path = root / input_path

    profiles_dir = root / (args.profiles_dir or paths.get("character_profiles_dir", "engines/audio/voice_profiles/characters"))
    schema_path = root / paths.get("character_schema_path", "engines/audio/voice_profiles/schema/character_profile.schema.json")
    registry = CharacterRegistry(profiles_dir=profiles_dir, schema_path=schema_path)

    dm = DialogueManager(registry=registry)
    script = dm.load_script(input_path)

    provider_name = (args.provider or config.get("default_provider", "elevenlabs")).strip().lower()
    provider = ProviderFactory.create(provider_name, config)
    if args.model and provider_name == "elevenlabs":
        lama = os.getenv("ELEVENLABS_MODEL_ID", "").strip()
        if lama and lama != args.model:
            print(f"@@MODEL_ENV {lama}")
        provider.model_id = args.model
    inspection = provider.inspect(verify_remote=False)

    usage_state_path = root / paths.get("usage_state_path", "config/usage_limits.json")
    usage_guard = UsageGuard(
        state_path=usage_state_path,
        max_requests_per_session=int(config.get("max_requests_per_session", 10)),
        free_tier_only=bool(config.get("free_tier_only", True)),
    )

    planned_turns = [t for t in script.dialogues if args.turn is None or t.turn_id == args.turn]

    print("=== Voice Generation Plan ===")
    print(f"  Scene / Episode   : {script.scene_id} ({script.episode_id})")
    print(f"  Provider          : {provider_name}")
    print(f"  Model             : {inspection.selected_model}")
    print(f"  FREE_TIER_ONLY    : {inspection.free_tier_only}")
    print(f"  Max Session Req   : {usage_guard.max_requests_per_session}")
    print(f"  Planned Turns     : {len(planned_turns)} (max API requests if uncached: {len(planned_turns)})")
    print(f"  Mode              : {'DRY-RUN (no external API calls)' if args.dry_run else 'LIVE GENERATION'}")
    print()

    output_base = root / paths.get("output_base_dir", "output/audio")
    out_dir = Path(args.output_dir) if args.output_dir else output_base / provider_name / script.scene_id

    results = dm.process_script(
        script=script,
        provider=provider,
        output_dir=out_dir,
        sample_rate=int(config.get("sample_rate", 24000)),
        enable_cache=(bool(config.get("enable_audio_cache", True)) and not args.no_cache),
        dry_run=args.dry_run,
        only_turn_id=args.turn,
        usage_guard=usage_guard,
        model_id=inspection.selected_model,
        # dibaca server MCP: baris yang sudah jadi disimpan walau baris berikutnya gagal
        on_result=lambda res: print(f"@@SELESAI {res.turn_id}", flush=True),
        short_names=bool(args.output_dir),
    )

    qc = AudioQualityChecker(config.get("quality_control", {}))
    run_qc = bool(config.get("enable_quality_control", True)) and not args.no_qc and not args.dry_run

    for res in results:
        status = "DRY-RUN" if res.dry_run else ("CACHED" if res.cached else ("OK" if res.success else "FAILED"))
        print(f"[{status}] {res.turn_id} | {res.character_id} | voice={res.voice_id} | path={res.output_path}")
        if res.dry_run:
            print(f"         Prompt: {res.metadata.get('text_sent') or res.metadata.get('provider_prompt', '')}")
        elif run_qc and res.output_path:
            report = qc.validate(res.output_path)
            qc_label = "PASS" if report.passed else "FAIL"
            print(
                f"         QC={qc_label} | dur={report.duration_sec:.2f}s | "
                f"sr={report.sample_rate}Hz | peak={report.peak_level:.3f}"
            )
            for w in report.warnings:
                print(f"         QC Warning: {w}")
            for e in report.errors:
                print(f"         QC Error  : {e}")

    if args.mix and not args.dry_run:
        mix_items = []
        turn_map = {t.turn_id: t for t in script.dialogues}
        for res in results:
            if res.success and res.output_path and res.output_path.exists():
                t = turn_map[res.turn_id]
                mix_items.append(
                    MixTrackItem(
                        audio_path=res.output_path,
                        pause_before_ms=t.pause_before_ms,
                        pause_after_ms=t.pause_after_ms,
                    )
                )
        if mix_items:
            mixer = AudioMixer(sample_rate=int(config.get("sample_rate", 24000)))
            master_path = output_base / "final" / f"{script.scene_id}_{provider_name}_master.wav"
            mixer.mix_dialogue_sequence(mix_items, master_path)
            print(f"\nMixed master WAV saved to: {master_path}")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
