"""Tests for Advanced VoiceDirector."""

from voice_engine.character_registry import CharacterRegistry
from voice_engine.config_manager import find_project_root
from voice_engine.voice_director import VoiceDirector


def test_voice_director_generates_directions_and_preserves_text():
    root = find_project_root()
    registry = CharacterRegistry(
        profiles_dir=root / "engines/audio/voice_profiles/characters",
        schema_path=root / "engines/audio/voice_profiles/schema/character_profile.schema.json",
    )
    bimo = registry.get("bimo")
    director = VoiceDirector()

    original_text = "Waduh! Gawat! Gue lupa bawa dompet!"
    directed = director.direct(
        profile=bimo,
        dialogue_text=original_text,
        emotion="nervous",
        delivery="cartoon_exaggerated",
        intensity=0.9,
        emphasis_words=["Waduh", "Gawat"],
        pause_after_ms=500,
    )

    # Original dialogue text must never be rewritten
    assert directed.dialogue_text == original_text
    assert "Waduh" in directed.performance_direction
    assert "Gawat" in directed.performance_direction
    assert "nervous" in directed.performance_direction
    assert "cartoon_exaggerated" in directed.performance_direction
    assert "Indonesian" in directed.gemini_style_prompt


def test_elevenlabs_audio_tags_only_applied_for_v3():
    root = find_project_root()
    registry = CharacterRegistry(
        profiles_dir=root / "engines/audio/voice_profiles/characters",
        schema_path=root / "engines/audio/voice_profiles/schema/character_profile.schema.json",
    )
    raka = registry.get("raka")
    director = VoiceDirector()
    text = "Hebat banget, Bim."

    v3_dir = director.direct(
        profile=raka,
        dialogue_text=text,
        emotion="sarcastic",
        delivery="sarcastic",
        elevenlabs_model_id="eleven_v3",
    )
    v2_dir = director.direct(
        profile=raka,
        dialogue_text=text,
        emotion="sarcastic",
        delivery="sarcastic",
        elevenlabs_model_id="eleven_multilingual_v2",
    )

    assert v3_dir.elevenlabs_supports_tags is True
    assert "[sarcastically]" in v3_dir.elevenlabs_text
    assert v2_dir.elevenlabs_supports_tags is False
    assert v2_dir.elevenlabs_text == text
