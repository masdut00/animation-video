"""Tests for data-driven CharacterRegistry."""

import json
from pathlib import Path

import pytest

from voice_engine.character_registry import (
    CharacterRegistry,
    DuplicateCharacterError,
    InvalidCharacterProfileError,
)
from voice_engine.config_manager import find_project_root


def _sample_profile(cid: str, name: str = "Test Char") -> dict:
    return {
        "character_id": cid,
        "display_name": name,
        "description": "Test cartoon character.",
        "character_role": "supporting",
        "provider": "gemini",
        "provider_voice_id": "Puck",
        "voice_name": "Puck",
        "language": "id-ID",
        "accent": "Natural Indonesian",
        "gender_presentation": "neutral",
        "age_presentation": "young adult",
        "pitch_description": "medium",
        "timbre": "bright",
        "vocal_texture": "clean",
        "speaking_style": "energetic",
        "personality": ["funny"],
        "default_emotion": "happy",
        "default_delivery": "funny",
        "speech_rate": "medium",
        "pitch_preference": "medium",
        "pronunciation_notes": ["Natural Indonesian"],
        "vocabulary_preferences": ["wah"],
        "slang_preferences": ["nih"],
        "sample_dialogue": "Halo semuanya!",
    }


def test_registry_discovers_project_profiles():
    root = find_project_root()
    registry = CharacterRegistry(
        profiles_dir=root / "engines/audio/voice_profiles/characters",
        schema_path=root / "engines/audio/voice_profiles/schema/character_profile.schema.json",
    )
    ids = registry.list_ids()
    assert "bimo" in ids
    assert "raka" in ids
    assert "narrator" in ids
    assert len(registry.all_profiles()) >= 3


def test_adding_new_profile_requires_no_code_change(tmp_path: Path):
    root = find_project_root()
    schema_path = root / "engines/audio/voice_profiles/schema/character_profile.schema.json"
    (tmp_path / "c1.json").write_text(json.dumps(_sample_profile("char_one", "Satu")), encoding="utf-8")
    (tmp_path / "c2.json").write_text(json.dumps(_sample_profile("char_two", "Dua")), encoding="utf-8")

    registry = CharacterRegistry(profiles_dir=tmp_path, schema_path=schema_path)
    assert registry.list_ids() == ["char_one", "char_two"]

    (tmp_path / "c3.json").write_text(json.dumps(_sample_profile("char_three", "Tiga")), encoding="utf-8")
    registry.reload()
    assert registry.list_ids() == ["char_one", "char_three", "char_two"]


def test_duplicate_character_id_rejected(tmp_path: Path):
    root = find_project_root()
    schema_path = root / "engines/audio/voice_profiles/schema/character_profile.schema.json"
    (tmp_path / "a.json").write_text(json.dumps(_sample_profile("dup_char", "A")), encoding="utf-8")
    (tmp_path / "b.json").write_text(json.dumps(_sample_profile("dup_char", "B")), encoding="utf-8")

    with pytest.raises(DuplicateCharacterError):
        CharacterRegistry(profiles_dir=tmp_path, schema_path=schema_path)


def test_invalid_profile_rejected(tmp_path: Path):
    root = find_project_root()
    schema_path = root / "engines/audio/voice_profiles/schema/character_profile.schema.json"
    (tmp_path / "bad.json").write_text(json.dumps({"character_id": "BAD ID!"}), encoding="utf-8")

    with pytest.raises(InvalidCharacterProfileError):
        CharacterRegistry(profiles_dir=tmp_path, schema_path=schema_path)
