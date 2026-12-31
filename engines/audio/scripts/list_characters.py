"""CLI: List all discovered and validated character voice profiles."""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

AUDIO_ENGINE_ROOT = Path(__file__).resolve().parents[1]
if str(AUDIO_ENGINE_ROOT) not in sys.path:
    sys.path.insert(0, str(AUDIO_ENGINE_ROOT))

from voice_engine.character_registry import CharacterRegistry
from voice_engine.config_manager import find_project_root, load_voice_config
from voice_engine.voice_consistency import VoiceConsistencyManager


def main() -> int:
    parser = argparse.ArgumentParser(description="List registered character voice profiles.")
    parser.add_argument("--provider", default=None, help="Inspect voice IDs for a specific provider (cartesia/gemini/elevenlabs).")
    args = parser.parse_args()

    root = find_project_root()
    config = load_voice_config(root)
    paths = config.get("paths", {})
    profiles_dir = root / paths.get("character_profiles_dir", "engines/audio/voice_profiles/characters")
    schema_path = root / paths.get("character_schema_path", "engines/audio/voice_profiles/schema/character_profile.schema.json")

    registry = CharacterRegistry(profiles_dir=profiles_dir, schema_path=schema_path)
    consistency = VoiceConsistencyManager()
    provider = (args.provider or config.get("default_provider", "gemini")).lower()

    profiles = registry.all_profiles()
    print(f"Found {len(profiles)} character profile(s) in {profiles_dir}:\n")
    for p in profiles:
        voice_id = p.get_provider_voice_id(provider)
        fp = consistency.compute_fingerprint(p, provider)
        print(f"- {p.character_id} ({p.display_name}) [{p.character_role}]")
        print(f"  Language/Accent : {p.language} | {p.accent}")
        print(f"  Default Style   : emotion={p.default_emotion}, delivery={p.default_delivery}, rate={p.speech_rate}")
        print(f"  {provider.upper()} Voice ID : {voice_id or 'belum diatur'} (fingerprint: {fp})")
        print(f"  Personality     : {', '.join(p.personality)}")
        print()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
