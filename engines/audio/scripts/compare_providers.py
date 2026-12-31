"""CLI: Compare Cartesia, Gemini, and ElevenLabs voice acting outputs (requires explicit authorization)."""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

AUDIO_ENGINE_ROOT = Path(__file__).resolve().parents[1]
if str(AUDIO_ENGINE_ROOT) not in sys.path:
    sys.path.insert(0, str(AUDIO_ENGINE_ROOT))

from voice_engine.character_registry import CharacterRegistry
from voice_engine.config_manager import UsageGuard, find_project_root, load_voice_config
from voice_engine.dialogue_manager import DialogueManager
from voice_engine.provider_factory import ProviderFactory


def main() -> int:
    parser = argparse.ArgumentParser(description="Compare Cartesia, Gemini, and ElevenLabs on the same dialogue script.")
    parser.add_argument(
        "--input",
        default="production/audio_tests/sample_dialogue.json",
        help="Path to dialogue JSON file.",
    )
    parser.add_argument("--dry-run", action="store_true", help="Preview all providers without API calls.")
    parser.add_argument(
        "--confirm-elevenlabs",
        action="store_true",
        help="Explicitly authorize the live comparison, including ElevenLabs (prevents accidental credit consumption).",
    )
    args = parser.parse_args()

    if not args.dry_run and not args.confirm_elevenlabs:
        print(
            "Refusing to run live comparison without --confirm-elevenlabs (or use --dry-run).\n"
            "This safeguard prevents unintended ElevenLabs credit consumption."
        )
        return 1

    root = find_project_root()
    config = load_voice_config(root)
    paths = config.get("paths", {})

    input_path = Path(args.input)
    if not input_path.is_absolute():
        input_path = root / input_path

    registry = CharacterRegistry(
        profiles_dir=root / paths.get("character_profiles_dir", "engines/audio/voice_profiles/characters"),
        schema_path=root / paths.get("character_schema_path", "engines/audio/voice_profiles/schema/character_profile.schema.json"),
    )
    dm = DialogueManager(registry=registry)
    script = dm.load_script(input_path)

    usage_guard = UsageGuard(
        state_path=root / paths.get("usage_state_path", "config/usage_limits.json"),
        max_requests_per_session=int(config.get("max_requests_per_session", 10)),
        free_tier_only=bool(config.get("free_tier_only", True)),
    )

    output_base = root / paths.get("output_base_dir", "output/audio")
    for prov_name in ("cartesia", "gemini", "elevenlabs"):
        missing = sorted(
            {t.character_id for t in script.dialogues if not registry.get(t.character_id).get_provider_voice_id(prov_name)}
        )
        if missing:
            print(f"Lewati {prov_name}: belum ada voice_id untuk {', '.join(missing)}.\n")
            continue
        provider = ProviderFactory.create(prov_name, config)
        info = provider.inspect(verify_remote=False)
        print(f"=== {prov_name.upper()} (model={info.selected_model}, dry_run={args.dry_run}) ===")
        results = dm.process_script(
            script=script,
            provider=provider,
            output_dir=output_base / prov_name / script.scene_id,
            sample_rate=int(config.get("sample_rate", 24000)),
            enable_cache=bool(config.get("enable_audio_cache", True)),
            dry_run=args.dry_run,
            usage_guard=usage_guard,
            model_id=info.selected_model,
        )
        for res in results:
            print(f"  {res.turn_id} ({res.character_id}) -> {res.output_path} | success={res.success}")
        print()

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
