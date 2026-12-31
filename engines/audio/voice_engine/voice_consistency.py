"""Voice identity consistency and deterministic fingerprinting."""

from __future__ import annotations

import hashlib
import json
from pathlib import Path
from typing import Any

from .character_registry import CharacterProfile


class VoiceConsistencyManager:
    """Tracks stable character voice fingerprints and detects profile drift."""

    def compute_fingerprint(self, profile: CharacterProfile, provider: str) -> str:
        """Compute a deterministic SHA-256 fingerprint of a character's voice identity."""
        payload = {
            "character_id": profile.character_id,
            "provider": provider.lower().strip(),
            "provider_voice_id": profile.get_provider_voice_id(provider),
            "language": profile.language,
            "accent": profile.accent,
            "pitch_description": profile.pitch_description,
            "timbre": profile.timbre,
            "vocal_texture": profile.vocal_texture,
            "speaking_style": profile.speaking_style,
            "speech_rate": profile.speech_rate,
            "pitch_preference": profile.pitch_preference,
            "pronunciation_notes": profile.pronunciation_notes,
            "provider_settings": profile.get_provider_settings(provider),
        }
        canonical = json.dumps(payload, sort_keys=True, ensure_ascii=False)
        return hashlib.sha256(canonical.encode("utf-8")).hexdigest()[:16]

    def compute_turn_cache_key(
        self,
        profile: CharacterProfile,
        provider: str,
        model_id: str,
        text: str,
        emotion: str,
        delivery: str,
        intensity: float,
    ) -> str:
        """Compute a cache key for an individual dialogue turn."""
        payload = {
            "voice_fingerprint": self.compute_fingerprint(profile, provider),
            "model_id": model_id,
            "text": text,
            "emotion": emotion,
            "delivery": delivery,
            "intensity": round(float(intensity), 3),
        }
        canonical = json.dumps(payload, sort_keys=True, ensure_ascii=False)
        return hashlib.sha256(canonical.encode("utf-8")).hexdigest()[:24]

    @staticmethod
    def is_cache_valid(audio_path: Path, metadata_path: Path, expected_cache_key: str) -> bool:
        """Return True if cached audio and matching metadata exist and are non-empty."""
        if not audio_path.exists() or audio_path.stat().st_size == 0:
            return False
        if not metadata_path.exists():
            return False
        try:
            meta: dict[str, Any] = json.loads(metadata_path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            return False
        return meta.get("cache_key") == expected_cache_key
