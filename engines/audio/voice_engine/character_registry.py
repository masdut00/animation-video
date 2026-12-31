"""Data-driven JSON character voice profile registry."""

from __future__ import annotations

import json
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import jsonschema


class CharacterRegistryError(Exception):
    """Base exception for character profile discovery and validation."""


class DuplicateCharacterError(CharacterRegistryError):
    """Raised when two character profiles share the same character_id."""


class InvalidCharacterProfileError(CharacterRegistryError):
    """Raised when a character profile fails JSON schema or domain validation."""


@dataclass
class CharacterProfile:
    """Validated character voice profile loaded from JSON."""

    character_id: str
    display_name: str
    description: str
    character_role: str
    provider: str
    provider_voice_id: str
    voice_name: str
    language: str
    accent: str
    gender_presentation: str
    age_presentation: str
    pitch_description: str
    timbre: str
    vocal_texture: str
    speaking_style: str
    personality: list[str]
    default_emotion: str
    default_delivery: str
    speech_rate: str
    pitch_preference: str
    pronunciation_notes: list[str]
    vocabulary_preferences: list[str]
    slang_preferences: list[str]
    sample_dialogue: str
    provider_overrides: dict[str, Any] = field(default_factory=dict)
    source_path: Path | None = None
    raw: dict[str, Any] = field(default_factory=dict)

    def get_provider_voice_id(self, provider: str) -> str:
        """Return the stable voice ID for the given provider."""
        prov = provider.lower().strip()
        overrides = self.provider_overrides.get(prov, {})
        if prov == "gemini":
            return str(overrides.get("voice_name") or self.voice_name or self.provider_voice_id)
        if prov == "elevenlabs":
            return str(overrides.get("voice_id") or self.provider_voice_id)
        if prov == "cartesia":
            # No fallback: provider_voice_id belongs to another provider.
            return str(overrides.get("voice_id") or "")
        return self.provider_voice_id

    def get_provider_settings(self, provider: str) -> dict[str, Any]:
        """Return provider-specific tuning settings from profile overrides."""
        prov = provider.lower().strip()
        settings = self.provider_overrides.get(prov, {})
        return dict(settings) if isinstance(settings, dict) else {}


class CharacterRegistry:
    """Discovers, validates, and indexes character profiles from JSON files."""

    def __init__(self, profiles_dir: Path, schema_path: Path | None = None) -> None:
        self.profiles_dir = Path(profiles_dir)
        self.schema_path = Path(schema_path) if schema_path else None
        self._schema: dict[str, Any] | None = None
        self._profiles: dict[str, CharacterProfile] = {}

        if self.schema_path is not None:
            if not self.schema_path.exists():
                raise CharacterRegistryError(f"Character schema not found: {self.schema_path}")
            self._schema = json.loads(self.schema_path.read_text(encoding="utf-8"))

        self.reload()

    def reload(self) -> None:
        """Discover and validate all JSON profiles in profiles_dir."""
        self._profiles.clear()
        if not self.profiles_dir.exists():
            raise CharacterRegistryError(f"Profiles directory not found: {self.profiles_dir}")

        for json_file in sorted(self.profiles_dir.glob("*.json")):
            profile = self._load_and_validate_file(json_file)
            if profile.character_id in self._profiles:
                existing = self._profiles[profile.character_id].source_path
                raise DuplicateCharacterError(
                    f"Duplicate character_id '{profile.character_id}' in {json_file} (already defined in {existing})"
                )
            self._profiles[profile.character_id] = profile

    def _load_and_validate_file(self, path: Path) -> CharacterProfile:
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
        except json.JSONDecodeError as exc:
            raise InvalidCharacterProfileError(f"Malformed JSON in {path}: {exc}") from exc

        if not isinstance(data, dict):
            raise InvalidCharacterProfileError(f"Profile {path} must be a JSON object.")

        if self._schema is not None:
            try:
                jsonschema.validate(instance=data, schema=self._schema)
            except jsonschema.ValidationError as exc:
                raise InvalidCharacterProfileError(
                    f"Schema validation failed for {path}: {exc.message}"
                ) from exc

        return CharacterProfile(
            character_id=data["character_id"],
            display_name=data["display_name"],
            description=data["description"],
            character_role=data["character_role"],
            provider=data["provider"],
            provider_voice_id=data["provider_voice_id"],
            voice_name=data["voice_name"],
            language=data["language"],
            accent=data["accent"],
            gender_presentation=data["gender_presentation"],
            age_presentation=data["age_presentation"],
            pitch_description=data["pitch_description"],
            timbre=data["timbre"],
            vocal_texture=data["vocal_texture"],
            speaking_style=data["speaking_style"],
            personality=list(data["personality"]),
            default_emotion=data["default_emotion"],
            default_delivery=data["default_delivery"],
            speech_rate=data["speech_rate"],
            pitch_preference=data["pitch_preference"],
            pronunciation_notes=list(data["pronunciation_notes"]),
            vocabulary_preferences=list(data["vocabulary_preferences"]),
            slang_preferences=list(data["slang_preferences"]),
            sample_dialogue=data["sample_dialogue"],
            provider_overrides=dict(data.get("provider_overrides", {})),
            source_path=path,
            raw=data,
        )

    def get(self, character_id: str) -> CharacterProfile:
        """Retrieve a validated character profile by ID."""
        cid = character_id.strip()
        if cid not in self._profiles:
            raise KeyError(
                f"Unknown character_id '{character_id}'. Available: {sorted(self._profiles.keys())}"
            )
        return self._profiles[cid]

    def list_ids(self) -> list[str]:
        """Return sorted list of registered character IDs."""
        return sorted(self._profiles.keys())

    def all_profiles(self) -> list[CharacterProfile]:
        """Return all registered character profiles sorted by character_id."""
        return [self._profiles[cid] for cid in self.list_ids()]
