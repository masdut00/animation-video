"""Cartesia TTS provider over the REST bytes endpoint."""

from __future__ import annotations

import io
import os
import wave
from pathlib import Path
from typing import Any

import httpx

from ..base_provider import (
    AuthenticationError,
    BaseVoiceProvider,
    ModelUnavailableError,
    ProviderError,
    ProviderInspection,
    QuotaExhaustedError,
    VoiceGenerationRequest,
    VoiceGenerationResult,
    redact_secret,
    sanitize_text_for_logs,
)

API_URL = "https://api.cartesia.ai/tts/bytes"
API_VERSION = "2026-08-14"


class CartesiaVoiceProvider(BaseVoiceProvider):
    """Cartesia Sonic TTS. No emotion tags: they are only meant for English."""

    provider_name = "cartesia"

    def __init__(self, config: dict[str, Any]) -> None:
        super().__init__(config)
        self.provider_cfg = config.get("providers", {}).get("cartesia", {})
        self.env_key = self.provider_cfg.get("env_key", "CARTESIA_API_KEY")
        self.model_env_key = self.provider_cfg.get("model_env_key", "CARTESIA_MODEL_ID")
        self.free_tier_only = bool(config.get("free_tier_only", True))
        env_model = os.getenv(self.model_env_key, "").strip()
        self.model_id: str = env_model or str(self.provider_cfg.get("default_model", "")).strip()

    def _get_api_key(self) -> str:
        return os.getenv(self.env_key, "").strip()

    def supports_emotion_control(self) -> bool:
        return False

    def supports_audio_tags(self) -> bool:
        return False

    def inspect(self, verify_remote: bool = False) -> ProviderInspection:
        api_key = self._get_api_key()
        warnings: list[str] = []
        if not api_key:
            warnings.append(f"Environment variable {self.env_key} is not set.")
        if verify_remote:
            warnings.append("Remote model verification is not available for Cartesia.")
        return ProviderInspection(
            provider=self.provider_name,
            configured=bool(api_key and self.model_id),
            api_key_masked=redact_secret(api_key),
            selected_model=self.model_id or "<unset>",
            free_tier_only=self.free_tier_only,
            sdk_installed=True,  # plain httpx, no SDK
            warnings=warnings,
            quota_status="Unknown locally (Cartesia free plan has monthly credit limits).",
        )

    def generate(self, request: VoiceGenerationRequest) -> VoiceGenerationResult:
        model_id = request.model_id or self.model_id
        if not model_id:
            raise ModelUnavailableError(f"Model Cartesia belum diatur ({self.model_env_key} atau voice_config.yaml).")
        voice_id = request.provider_voice_id
        if not voice_id:
            raise ProviderError(
                f"Karakter '{request.character_id}' belum punya provider_overrides.cartesia.voice_id."
            )

        result = VoiceGenerationResult(
            success=True,
            provider=self.provider_name,
            model=model_id,
            voice_id=voice_id,
            turn_id=request.turn_id,
            character_id=request.character_id,
            output_path=request.output_path,
        )
        if request.dry_run:
            result.dry_run = True
            result.metadata = {"dry_run": True, "text_sent": request.dialogue_text}
            return result

        api_key = self._get_api_key()
        if not api_key:
            raise AuthenticationError(f"{self.env_key} belum diisi di .env.")

        try:
            response = httpx.post(
                API_URL,
                headers={"Authorization": f"Bearer {api_key}", "Cartesia-Version": API_VERSION},
                json={
                    "model_id": model_id,
                    "transcript": request.dialogue_text,
                    "voice": {"id": voice_id},
                    "language": request.language.split("-")[0],
                    "output_format": {
                        "container": "wav",
                        "encoding": "pcm_s16le",
                        "sample_rate": request.sample_rate,
                    },
                },
                timeout=60.0,
            )
        except httpx.HTTPError as exc:
            raise ProviderError(f"Cartesia gagal dihubungi: {sanitize_text_for_logs(str(exc), [api_key])}") from exc

        status = response.status_code
        if status != 200:
            detail = f"HTTP {status}: {sanitize_text_for_logs(response.text, [api_key])[:300]}"
            if status in (401, 403):
                raise AuthenticationError(f"Kunci atau paket Cartesia ditolak. {detail}")
            if status in (402, 429):
                raise QuotaExhaustedError(f"Kuota Cartesia habis atau terlalu sering (tanpa coba ulang). {detail}")
            if status == 404:
                raise ModelUnavailableError(f"Suara atau model Cartesia tidak ditemukan. {detail}")
            raise ProviderError(f"Cartesia gagal membuat suara. {detail}")

        # The endpoint streams, so header sizes may be placeholders: re-write from the real frames.
        try:
            with wave.open(io.BytesIO(response.content), "rb") as src:
                params = src.getparams()
                frames = src.readframes(params.nframes)
        except (wave.Error, EOFError) as exc:
            raise ProviderError("Cartesia tidak mengembalikan audio WAV yang valid.") from exc
        if not frames:
            raise ProviderError("Cartesia mengembalikan audio kosong.")

        out_path = Path(request.output_path)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        with wave.open(str(out_path), "wb") as dst:
            dst.setparams(params._replace(nframes=0))  # header count comes from the frames written
            dst.writeframes(frames)

        result.output_path = out_path
        result.duration_sec = len(frames) / (params.nchannels * params.sampwidth * params.framerate)
        result.sample_rate = params.framerate
        return result
