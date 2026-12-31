"""ElevenLabs TTS provider, the default for every character."""

from __future__ import annotations

import io
import os
import wave
from pathlib import Path
from typing import Any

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


def _pcm_to_wav_bytes(pcm_bytes: bytes, sample_rate: int = 24000) -> bytes:
    if pcm_bytes[:4] == b"RIFF" and pcm_bytes[8:12] == b"WAVE":
        return pcm_bytes
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        wf.writeframes(pcm_bytes)
    return buf.getvalue()


class ElevenLabsVoiceProvider(BaseVoiceProvider):
    """Primary TTS provider using the official ElevenLabs Python SDK."""

    provider_name = "elevenlabs"

    def __init__(self, config: dict[str, Any]) -> None:
        super().__init__(config)
        self.provider_cfg = config.get("providers", {}).get("elevenlabs", {})
        self.env_key = self.provider_cfg.get("env_key", "ELEVENLABS_API_KEY")
        self.model_env_key = self.provider_cfg.get("model_env_key", "ELEVENLABS_MODEL_ID")
        self.free_tier_only = bool(config.get("free_tier_only", True))
        env_model = os.getenv(self.model_env_key, "").strip()
        self.model_id: str = env_model or str(self.provider_cfg.get("default_model", "eleven_v4")).strip()

    def _get_api_key(self) -> str:
        return os.getenv(self.env_key, "").strip()

    @staticmethod
    def _sdk_available() -> bool:
        try:
            from elevenlabs.client import ElevenLabs  # noqa: F401
            return True
        except ImportError:
            return False

    def supports_emotion_control(self) -> bool:
        # Expressive delivery is driven via voice_settings & v3 audio tags
        return True

    def supports_audio_tags(self, model_id: str | None = None) -> bool:
        tag_models = self.provider_cfg.get("audio_tag_models", ["eleven_v4", "eleven_v3"])
        return (model_id or self.model_id) in tag_models

    def inspect(self, verify_remote: bool = False) -> ProviderInspection:
        api_key = self._get_api_key()
        sdk_ok = self._sdk_available()
        warnings: list[str] = []

        if not api_key:
            warnings.append(f"Environment variable {self.env_key} is not set.")
        if not sdk_ok:
            warnings.append("Package 'elevenlabs' is not installed in the active Python environment.")

        inspection = ProviderInspection(
            provider=self.provider_name,
            configured=bool(api_key and self.model_id),
            api_key_masked=redact_secret(api_key),
            selected_model=self.model_id or "<unset>",
            free_tier_only=self.free_tier_only,
            sdk_installed=sdk_ok,
            model_verified=None,
            free_tier_eligible=None,
            warnings=warnings,
            quota_status="Unknown locally (ElevenLabs free plan has monthly character credit limits).",
            details={
                "supports_audio_tags": self.supports_audio_tags(),
                "available_models_configured": self.provider_cfg.get("available_models", []),
            },
        )

        if verify_remote and api_key and sdk_ok:
            try:
                from elevenlabs.client import ElevenLabs

                client = ElevenLabs(api_key=api_key)
                models = client.models.list()
                model_ids = [getattr(m, "model_id", "") for m in models if getattr(m, "model_id", "")]
                inspection.available_models_sample = model_ids[:15]
                inspection.model_verified = self.model_id in model_ids
                if not inspection.model_verified:
                    inspection.warnings.append(
                        f"Model '{self.model_id}' not found in account models."
                    )
            except Exception as exc:
                safe_msg = sanitize_text_for_logs(str(exc), [api_key])
                inspection.model_verified = False
                inspection.warnings.append(f"Remote ElevenLabs verification failed: {safe_msg}")

        return inspection

    def generate(self, request: VoiceGenerationRequest) -> VoiceGenerationResult:
        model_id = request.model_id or self.model_id
        voice_id = request.provider_voice_id
        if not voice_id:
            raise ProviderError(
                f"Karakter '{request.character_id}' belum punya voice_id ElevenLabs. "
                "Isi provider_overrides.elevenlabs.voice_id di profil suaranya."
            )
        text_to_send = (
            request.inline_tagged_text
            if (self.supports_audio_tags(model_id) and request.inline_tagged_text)
            else request.dialogue_text
        )

        if request.dry_run:
            return VoiceGenerationResult(
                success=True,
                provider=self.provider_name,
                model=model_id,
                voice_id=voice_id,
                turn_id=request.turn_id,
                character_id=request.character_id,
                output_path=request.output_path,
                dry_run=True,
                metadata={
                    "dry_run": True,
                    "supports_audio_tags": self.supports_audio_tags(model_id),
                    "text_sent": text_to_send,
                },
            )

        api_key = self._get_api_key()
        if not api_key:
            raise AuthenticationError(
                f"Missing {self.env_key}. Set it in .env before generating voices."
            )

        if not self._sdk_available():
            raise ProviderError("elevenlabs SDK is not installed. Run: pip install elevenlabs")

        from elevenlabs.client import ElevenLabs

        client = ElevenLabs(api_key=api_key)
        voice_settings = {
            "stability": float(request.voice_settings.get("stability", 0.5)),
            "similarity_boost": float(request.voice_settings.get("similarity_boost", 0.75)),
            "style": float(request.voice_settings.get("style", 0.45)),
        }
        # Eleven v4 hanya punya stability dan similarity; style tidak tersedia
        if model_id.startswith("eleven_v4"):
            del voice_settings["style"]
        # v3 tidak punya similarity; stability-nya tiga preset (Creative, Natural, Robust)
        elif model_id.startswith("eleven_v3"):
            del voice_settings["similarity_boost"]
            voice_settings["stability"] = round(voice_settings["stability"] * 2) / 2

        out_format = str(self.provider_cfg.get("default_output_format", "pcm_24000"))
        try:
            audio_iter = client.text_to_speech.convert(
                text=text_to_send,
                voice_id=voice_id,
                model_id=model_id,
                output_format=out_format,
                voice_settings=voice_settings,
            )
            raw_bytes = b"".join(audio_iter) if not isinstance(audio_iter, (bytes, bytearray)) else bytes(audio_iter)
        except Exception as exc:
            safe_msg = sanitize_text_for_logs(str(exc), [api_key])
            lower = safe_msg.lower()
            if "401" in lower or "403" in lower or "unauthorized" in lower:
                raise AuthenticationError(f"ElevenLabs authentication/plan error: {safe_msg}") from exc
            if "429" in lower or "quota" in lower or "credit" in lower:
                raise QuotaExhaustedError(f"ElevenLabs quota/credits exhausted: {safe_msg}") from exc
            if "404" in lower or "voice" in lower and "not found" in lower:
                raise ModelUnavailableError(f"ElevenLabs voice/model unavailable: {safe_msg}") from exc
            raise ProviderError(f"ElevenLabs TTS generation failed: {safe_msg}") from exc

        wav_bytes = _pcm_to_wav_bytes(raw_bytes, sample_rate=request.sample_rate)
        out_path = Path(request.output_path)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_bytes(wav_bytes)

        with wave.open(str(out_path), "rb") as wf:
            rate = wf.getframerate()
            frames = wf.getnframes()
            duration_sec = frames / float(rate) if rate > 0 else 0.0

        return VoiceGenerationResult(
            success=True,
            provider=self.provider_name,
            model=model_id,
            voice_id=voice_id,
            turn_id=request.turn_id,
            character_id=request.character_id,
            output_path=out_path,
            dry_run=False,
            duration_sec=duration_sec,
            sample_rate=request.sample_rate,
        )
