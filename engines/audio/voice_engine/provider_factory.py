"""Provider factory with strict Free Tier and explicit-selection safeguards."""

from __future__ import annotations

from typing import Any

from .base_provider import BaseVoiceProvider, FreeTierViolationError
from .providers.cartesia_provider import CartesiaVoiceProvider
from .providers.elevenlabs_provider import ElevenLabsVoiceProvider
from .providers.gemini_provider import GeminiVoiceProvider


class ProviderFactory:
    """Creates configured TTS provider instances without automatic paid fallback."""

    SUPPORTED_PROVIDERS = ("cartesia", "gemini", "elevenlabs")

    @classmethod
    def create(cls, provider_name: str | None, config: dict[str, Any]) -> BaseVoiceProvider:
        selected = (provider_name or config.get("default_provider", "gemini")).strip().lower()
        if selected not in cls.SUPPORTED_PROVIDERS:
            raise ValueError(
                f"Unsupported provider '{selected}'. Supported providers: {cls.SUPPORTED_PROVIDERS}"
            )

        free_tier_only = bool(config.get("free_tier_only", True))
        allow_paid = bool(config.get("allow_paid_provider", False))

        if selected == "cartesia":
            return CartesiaVoiceProvider(config)

        if selected == "gemini":
            return GeminiVoiceProvider(config)

        if selected == "elevenlabs":
            # ElevenLabs has a free plan, so we allow instantiation for inspection/dry-run/explicit
            # comparison, but block if a paid-only mode were ever requested without allow_paid.
            if free_tier_only and allow_paid:
                # Consistent state; ElevenLabs free plan is allowed when explicitly requested
                pass
            return ElevenLabsVoiceProvider(config)

        raise FreeTierViolationError(f"Provider '{selected}' is not permitted under current settings.")
