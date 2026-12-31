"""Base provider interfaces, data models, exceptions, and secret redaction."""

from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any


class ProviderError(Exception):
    """Base error for TTS provider operations."""


class AuthenticationError(ProviderError):
    """Raised when an API key is missing or rejected."""


class QuotaExhaustedError(ProviderError):
    """Raised when provider rate limit or quota is exhausted."""


class ModelUnavailableError(ProviderError):
    """Raised when the configured model is not available."""


class FreeTierViolationError(ProviderError):
    """Raised when an operation would violate FREE_TIER_ONLY safeguards."""


def redact_secret(value: str | None) -> str:
    """Return a safely masked representation of a secret/API key."""
    if not value:
        return "<not_set>"
    stripped = value.strip()
    if len(stripped) <= 8:
        return "***"
    return f"{stripped[:4]}...{stripped[-4:]}"


def sanitize_text_for_logs(text: str, secrets: list[str | None] | None = None) -> str:
    """Remove any known secret values from a log or error string."""
    cleaned = text
    if secrets:
        for secret in secrets:
            if secret and len(secret.strip()) >= 4:
                cleaned = cleaned.replace(secret.strip(), redact_secret(secret))
    return cleaned


@dataclass(frozen=True)
class VoiceGenerationRequest:
    """Normalized request passed from DialogueManager / VoiceDirector to a provider."""

    turn_id: str
    character_id: str
    dialogue_text: str
    performance_direction: str
    provider_prompt: str
    provider_voice_id: str
    language: str = "id-ID"
    emotion: str = "neutral"
    delivery: str = "relaxed"
    intensity: float = 0.7
    sample_rate: int = 24000
    output_path: Path = Path("output.wav")
    model_id: str | None = None
    inline_tagged_text: str | None = None
    voice_settings: dict[str, Any] = field(default_factory=dict)
    dry_run: bool = False


@dataclass
class VoiceGenerationResult:
    """Result returned by a TTS provider."""

    success: bool
    provider: str
    model: str
    voice_id: str
    turn_id: str
    character_id: str
    output_path: Path | None = None
    dry_run: bool = False
    cached: bool = False
    duration_sec: float | None = None
    sample_rate: int | None = None
    metadata: dict[str, Any] = field(default_factory=dict)
    error: str | None = None


@dataclass
class ProviderInspection:
    """Diagnostic status of a provider without performing billable generation."""

    provider: str
    configured: bool
    api_key_masked: str
    selected_model: str
    free_tier_only: bool
    sdk_installed: bool
    model_verified: bool | None = None
    free_tier_eligible: bool | None = None
    available_models_sample: list[str] = field(default_factory=list)
    quota_status: str = "Unknown (provider does not expose remaining free-tier quota locally)"
    warnings: list[str] = field(default_factory=list)
    details: dict[str, Any] = field(default_factory=dict)


class BaseVoiceProvider(ABC):
    """Abstract base class for all TTS voice acting providers."""

    provider_name: str = "base"

    def __init__(self, config: dict[str, Any]) -> None:
        self.config = config

    @abstractmethod
    def inspect(self, verify_remote: bool = False) -> ProviderInspection:
        """Inspect provider configuration and optionally verify model availability."""

    @abstractmethod
    def generate(self, request: VoiceGenerationRequest) -> VoiceGenerationResult:
        """Generate speech audio for a single dialogue turn."""

    @abstractmethod
    def supports_emotion_control(self) -> bool:
        """Return whether the configured model supports emotion/style instructions."""

    @abstractmethod
    def supports_audio_tags(self) -> bool:
        """Return whether the configured model supports inline audio tags."""
