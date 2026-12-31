"""Google Gemini TTS provider with strict Free Tier safeguards."""

from __future__ import annotations

import io
import os
import wave
from pathlib import Path
from typing import Any

from ..base_provider import (
    AuthenticationError,
    BaseVoiceProvider,
    FreeTierViolationError,
    ModelUnavailableError,
    ProviderError,
    ProviderInspection,
    QuotaExhaustedError,
    VoiceGenerationRequest,
    VoiceGenerationResult,
    redact_secret,
    sanitize_text_for_logs,
)


def _wrap_pcm_as_wav(raw_bytes: bytes, sample_rate: int = 24000, channels: int = 1, sample_width: int = 2) -> bytes:
    """Ensure audio bytes have a valid RIFF WAV header."""
    if raw_bytes[:4] == b"RIFF" and raw_bytes[8:12] == b"WAVE":
        return raw_bytes
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        wf.setnchannels(channels)
        wf.setsampwidth(sample_width)
        wf.setframerate(sample_rate)
        wf.writeframes(raw_bytes)
    return buf.getvalue()


class GeminiVoiceProvider(BaseVoiceProvider):
    """Primary TTS provider using the official Google Gen AI SDK."""

    provider_name = "gemini"

    def __init__(self, config: dict[str, Any]) -> None:
        super().__init__(config)
        self.provider_cfg = config.get("providers", {}).get("gemini", {})
        self.env_key = self.provider_cfg.get("env_key", "GEMINI_API_KEY")
        self.model_env_key = self.provider_cfg.get("model_env_key", "GEMINI_TTS_MODEL")
        self.free_tier_only = bool(config.get("free_tier_only", True))
        self.free_tier_eligible_models: list[str] = list(
            self.provider_cfg.get("free_tier_eligible_models", [])
        )
        env_model = os.getenv(self.model_env_key, "").strip()
        self.model_id: str = env_model or str(self.provider_cfg.get("default_model", "")).strip()

    def _get_api_key(self) -> str:
        return os.getenv(self.env_key, "").strip()

    @staticmethod
    def _sdk_available() -> bool:
        try:
            from google import genai  # noqa: F401
            return True
        except ImportError:
            return False

    def _assert_free_tier_eligible(self, model_id: str) -> None:
        if not model_id:
            raise ModelUnavailableError("No Gemini TTS model configured (set GEMINI_TTS_MODEL or voice_config.yaml).")
        if self.free_tier_only and model_id not in self.free_tier_eligible_models:
            raise FreeTierViolationError(
                f"Model '{model_id}' is not in free_tier_eligible_models {self.free_tier_eligible_models}. "
                "FREE_TIER_ONLY is enabled; refusing to switch or call unverified/paid models."
            )

    def supports_emotion_control(self) -> bool:
        return bool(self.provider_cfg.get("supports_speech_metadata", True))

    def supports_audio_tags(self) -> bool:
        return bool(self.provider_cfg.get("supports_inline_tags", True))

    def inspect(self, verify_remote: bool = False) -> ProviderInspection:
        api_key = self._get_api_key()
        sdk_ok = self._sdk_available()
        warnings: list[str] = []
        eligible = self.model_id in self.free_tier_eligible_models if self.model_id else False

        if not api_key:
            warnings.append(f"Environment variable {self.env_key} is not set.")
        if not sdk_ok:
            warnings.append("Package 'google-genai' is not installed in the active Python environment.")
        if not self.model_id:
            warnings.append("No Gemini TTS model configured.")
        elif self.free_tier_only and not eligible:
            warnings.append(
                f"Configured model '{self.model_id}' is not in free_tier_eligible_models {self.free_tier_eligible_models}."
            )

        inspection = ProviderInspection(
            provider=self.provider_name,
            configured=bool(api_key and self.model_id),
            api_key_masked=redact_secret(api_key),
            selected_model=self.model_id or "<unset>",
            free_tier_only=self.free_tier_only,
            sdk_installed=sdk_ok,
            model_verified=None,
            free_tier_eligible=eligible,
            warnings=warnings,
            details={
                "max_speakers_per_request": self.provider_cfg.get("max_speakers_per_request", 2),
                "prebuilt_voices": self.provider_cfg.get("available_prebuilt_voices", []),
            },
        )

        if verify_remote and api_key and sdk_ok:
            try:
                from google import genai

                client = genai.Client(api_key=api_key)
                models = [m.name.replace("models/", "") for m in client.models.list() if getattr(m, "name", None)]
                tts_models = [m for m in models if "tts" in m.lower()]
                inspection.available_models_sample = tts_models[:15] or models[:15]
                inspection.model_verified = self.model_id in models
                if not inspection.model_verified:
                    inspection.warnings.append(
                        f"Model '{self.model_id}' was not found in account model listing."
                    )
            except Exception as exc:
                safe_msg = sanitize_text_for_logs(str(exc), [api_key])
                inspection.model_verified = False
                inspection.warnings.append(f"Remote model verification failed: {safe_msg}")

        return inspection

    def generate(self, request: VoiceGenerationRequest) -> VoiceGenerationResult:
        model_id = request.model_id or self.model_id
        self._assert_free_tier_eligible(model_id)

        if request.dry_run:
            return VoiceGenerationResult(
                success=True,
                provider=self.provider_name,
                model=model_id,
                voice_id=request.provider_voice_id,
                turn_id=request.turn_id,
                character_id=request.character_id,
                output_path=request.output_path,
                dry_run=True,
                metadata={
                    "dry_run": True,
                    "provider_prompt": request.provider_prompt,
                    "dialogue_text": request.dialogue_text,
                },
            )

        api_key = self._get_api_key()
        if not api_key:
            raise AuthenticationError(
                f"Missing {self.env_key}. Set it in .env or environment before generating audio."
            )

        if not self._sdk_available():
            raise ProviderError("google-genai SDK is not installed. Run: pip install google-genai")

        from google import genai
        from google.genai import types

        client = genai.Client(api_key=api_key)
        voice_name = request.provider_voice_id or str(self.provider_cfg.get("default_voice_name", "Kore"))
        text_input = request.inline_tagged_text or request.dialogue_text

        config_kwargs: dict[str, Any] = {
            "response_modalities": ["AUDIO"],
            "speech_config": types.SpeechConfig(
                voice_config=types.VoiceConfig(
                    prebuilt_voice_config=types.PrebuiltVoiceConfig(voice_name=voice_name)
                )
            ),
        }

        # Pass performance style via speech_metadata if supported by the installed SDK
        if self.supports_emotion_control() and request.provider_prompt:
            if hasattr(types.GenerateContentConfig, "model_fields") and "speech_metadata" in types.GenerateContentConfig.model_fields:
                config_kwargs["speech_metadata"] = {"style": request.provider_prompt}
            else:
                # Fallback: prepend direction cleanly only if SDK lacks speech_metadata field
                text_input = f"[Style: {request.provider_prompt}]\n{text_input}"

        try:
            response = client.models.generate_content(
                model=model_id,
                contents=text_input,
                config=types.GenerateContentConfig(**config_kwargs),
            )
        except Exception as exc:
            safe_msg = sanitize_text_for_logs(str(exc), [api_key])
            lower = safe_msg.lower()
            if "429" in lower or "resource_exhausted" in lower or "quota" in lower:
                raise QuotaExhaustedError(f"Gemini quota/rate limit reached (no auto-retry): {safe_msg}") from exc
            if "401" in lower or "403" in lower or "api key" in lower or "unauthenticated" in lower:
                raise AuthenticationError(f"Gemini authentication error: {safe_msg}") from exc
            if "404" in lower or "not found" in lower:
                raise ModelUnavailableError(f"Gemini model '{model_id}' unavailable: {safe_msg}") from exc
            raise ProviderError(f"Gemini TTS generation failed: {safe_msg}") from exc

        audio_bytes = self._extract_audio_bytes(response)
        if not audio_bytes:
            raise ProviderError("Gemini returned a response without inline audio data.")

        wav_bytes = _wrap_pcm_as_wav(audio_bytes, sample_rate=request.sample_rate, channels=1, sample_width=2)
        out_path = Path(request.output_path)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_bytes(wav_bytes)

        duration_sec = self._read_wav_duration(out_path)
        return VoiceGenerationResult(
            success=True,
            provider=self.provider_name,
            model=model_id,
            voice_id=voice_name,
            turn_id=request.turn_id,
            character_id=request.character_id,
            output_path=out_path,
            dry_run=False,
            duration_sec=duration_sec,
            sample_rate=request.sample_rate,
        )

    @staticmethod
    def _extract_audio_bytes(response: Any) -> bytes | None:
        candidates = getattr(response, "candidates", None) or []
        for cand in candidates:
            content = getattr(cand, "content", None)
            parts = getattr(content, "parts", None) or []
            for part in parts:
                inline = getattr(part, "inline_data", None)
                if inline and getattr(inline, "data", None):
                    return bytes(inline.data)
        return None

    @staticmethod
    def _read_wav_duration(path: Path) -> float:
        with wave.open(str(path), "rb") as wf:
            rate = wf.getframerate()
            frames = wf.getnframes()
            return frames / float(rate) if rate > 0 else 0.0
