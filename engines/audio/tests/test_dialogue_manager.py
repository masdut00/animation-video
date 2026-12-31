"""Tests for DialogueManager validation, ordering, and dry-run execution."""

from pathlib import Path

import pytest

from voice_engine.character_registry import CharacterRegistry
from voice_engine.config_manager import find_project_root, load_voice_config
from voice_engine.dialogue_manager import DialogueManager, DialogueValidationError
from voice_engine.provider_factory import ProviderFactory


def test_sample_dialogue_validates_and_preserves_order(tmp_path: Path):
    root = find_project_root()
    config = load_voice_config(root)
    registry = CharacterRegistry(
        profiles_dir=root / "engines/audio/voice_profiles/characters",
        schema_path=root / "engines/audio/voice_profiles/schema/character_profile.schema.json",
    )
    dm = DialogueManager(registry=registry)
    script = dm.load_script(root / "production/audio_tests/sample_dialogue.json")

    assert [t.turn_id for t in script.dialogues] == ["turn_001", "turn_002", "turn_003"]
    assert [t.character_id for t in script.dialogues] == ["bimo", "raka", "narrator"]

    provider = ProviderFactory.create("gemini", config)
    results = dm.process_script(script=script, provider=provider, output_dir=tmp_path, dry_run=True)
    assert len(results) == 3
    assert all(r.success and r.dry_run for r in results)


def test_unknown_character_id_rejected():
    root = find_project_root()
    registry = CharacterRegistry(
        profiles_dir=root / "engines/audio/voice_profiles/characters",
        schema_path=root / "engines/audio/voice_profiles/schema/character_profile.schema.json",
    )
    dm = DialogueManager(registry=registry)
    bad_payload = {
        "scene_id": "scene_bad",
        "language": "id-ID",
        "dialogues": [
            {
                "turn_id": "turn_001",
                "character_id": "non_existent_character",
                "text": "Halo!",
                "emotion": "happy",
                "delivery": "funny",
            }
        ],
    }
    with pytest.raises(DialogueValidationError, match="unknown character_id"):
        dm.validate_script_dict(bad_payload)
