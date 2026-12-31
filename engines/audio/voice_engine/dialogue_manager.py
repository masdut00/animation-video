"""Dialogue management, validation, caching, and turn-level orchestration."""

from __future__ import annotations

import hashlib
import json
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Callable

from .base_provider import BaseVoiceProvider, VoiceGenerationRequest, VoiceGenerationResult
from .character_registry import CharacterRegistry
from .config_manager import UsageGuard
from .emotion_controller import EmotionController
from .voice_consistency import VoiceConsistencyManager
from .voice_director import VoiceDirector


class DialogueValidationError(ValueError):
    """Raised when a dialogue JSON file fails structural or semantic validation."""


@dataclass
class DialogueTurn:
    turn_id: str
    character_id: str
    text: str
    emotion: str
    delivery: str
    intensity: float = 0.75
    pause_before_ms: int = 0
    pause_after_ms: int = 350
    provider_override: str | None = None
    emphasis_words: list[str] = field(default_factory=list)
    context: str | None = None
    # keterangan milik pemanggil, disalin apa adanya ke meta
    catatan: Any = None


@dataclass
class DialogueScript:
    scene_id: str
    language: str
    dialogues: list[DialogueTurn]
    episode_id: str = "episode_001"
    description: str = ""


class DialogueManager:
    """Loads, validates, caches, and executes dialogue turn generation."""

    def __init__(
        self,
        registry: CharacterRegistry,
        director: VoiceDirector | None = None,
        consistency: VoiceConsistencyManager | None = None,
        emotion_controller: EmotionController | None = None,
    ) -> None:
        self.registry = registry
        self.emotion_controller = emotion_controller or EmotionController()
        self.director = director or VoiceDirector(emotion_controller=self.emotion_controller)
        self.consistency = consistency or VoiceConsistencyManager()

    def load_script(self, dialogue_path: Path) -> DialogueScript:
        """Load and validate a dialogue JSON file."""
        path = Path(dialogue_path)
        if not path.exists():
            raise FileNotFoundError(f"Dialogue file not found: {path}")

        try:
            raw = json.loads(path.read_text(encoding="utf-8"))
        except json.JSONDecodeError as exc:
            raise DialogueValidationError(f"Malformed JSON in {path}: {exc}") from exc

        return self.validate_script_dict(raw)

    def validate_script_dict(self, raw: dict[str, Any]) -> DialogueScript:
        """Validate raw dictionary structure, character IDs, emotions, and deliveries."""
        if not isinstance(raw, dict):
            raise DialogueValidationError("Dialogue root must be a JSON object.")

        scene_id = str(raw.get("scene_id", "")).strip()
        if not scene_id:
            raise DialogueValidationError("Missing required field 'scene_id'.")

        language = str(raw.get("language", "id-ID")).strip()
        turns_raw = raw.get("dialogues")
        if not isinstance(turns_raw, list) or not turns_raw:
            raise DialogueValidationError("'dialogues' must be a non-empty list.")

        seen_turns: set[str] = set()
        turns: list[DialogueTurn] = []

        for idx, item in enumerate(turns_raw):
            if not isinstance(item, dict):
                raise DialogueValidationError(f"Dialogue item at index {idx} must be an object.")

            turn_id = str(item.get("turn_id", "")).strip()
            if not turn_id:
                raise DialogueValidationError(f"Dialogue item at index {idx} missing 'turn_id'.")
            if turn_id in seen_turns:
                raise DialogueValidationError(f"Duplicate turn_id '{turn_id}'.")
            seen_turns.add(turn_id)

            character_id = str(item.get("character_id", "")).strip()
            if not character_id:
                raise DialogueValidationError(f"Turn '{turn_id}' missing 'character_id'.")
            try:
                profile = self.registry.get(character_id)
            except KeyError as exc:
                raise DialogueValidationError(f"Turn '{turn_id}' references unknown character_id '{character_id}'.") from exc

            text = str(item.get("text", ""))
            if not text.strip():
                raise DialogueValidationError(f"Turn '{turn_id}' has empty 'text'.")

            emotion = self.emotion_controller.validate_emotion(
                str(item.get("emotion") or profile.default_emotion)
            )
            delivery = self.emotion_controller.validate_delivery(
                str(item.get("delivery") or profile.default_delivery)
            )
            intensity = self.emotion_controller.validate_intensity(item.get("intensity", 0.75))

            pause_before = int(item.get("pause_before_ms", 0))
            pause_after = int(item.get("pause_after_ms", 350))
            if pause_before < 0 or pause_after < 0:
                raise DialogueValidationError(f"Turn '{turn_id}' pause values must be >= 0.")

            provider_override = item.get("provider")
            if provider_override is not None:
                provider_override = str(provider_override).strip().lower()

            turns.append(
                DialogueTurn(
                    turn_id=turn_id,
                    character_id=character_id,
                    text=text,
                    emotion=emotion,
                    delivery=delivery,
                    intensity=intensity,
                    pause_before_ms=pause_before,
                    pause_after_ms=pause_after,
                    provider_override=provider_override,
                    emphasis_words=list(item.get("emphasis_words", [])),
                    context=item.get("context"),
                    catatan=item.get("catatan"),
                )
            )

        return DialogueScript(
            scene_id=scene_id,
            language=language,
            dialogues=turns,
            episode_id=str(raw.get("episode_id", scene_id)),
            description=str(raw.get("description", "")),
        )

    def process_script(
        self,
        script: DialogueScript,
        provider: BaseVoiceProvider,
        output_dir: Path,
        sample_rate: int = 24000,
        enable_cache: bool = True,
        dry_run: bool = False,
        only_turn_id: str | None = None,
        usage_guard: UsageGuard | None = None,
        model_id: str | None = None,
        on_result: Callable[[VoiceGenerationResult], None] | None = None,
        short_names: bool = False,
    ) -> list[VoiceGenerationResult]:
        """Generate (or dry-run) audio for every turn in dialogue order."""
        output_dir = Path(output_dir)
        output_dir.mkdir(parents=True, exist_ok=True)
        results: list[VoiceGenerationResult] = []
        tag_models = provider.config["providers"]["elevenlabs"]["audio_tag_models"]

        selected_turns = [
            t for t in script.dialogues if only_turn_id is None or t.turn_id == only_turn_id
        ]
        if only_turn_id is not None and not selected_turns:
            raise DialogueValidationError(f"Turn '{only_turn_id}' not found in scene '{script.scene_id}'.")

        for turn in selected_turns:
            profile = self.registry.get(turn.character_id)
            prov_name = turn.provider_override or provider.provider_name
            voice_id = profile.get_provider_voice_id(prov_name)
            resolved_model = model_id or getattr(provider, "model_id", "unknown")

            directed = self.director.direct(
                profile=profile,
                dialogue_text=turn.text,
                emotion=turn.emotion,
                delivery=turn.delivery,
                intensity=turn.intensity,
                emphasis_words=turn.emphasis_words,
                context=turn.context,
                pause_before_ms=turn.pause_before_ms,
                pause_after_ms=turn.pause_after_ms,
                elevenlabs_model_id=resolved_model,
                audio_tag_models=tag_models,
            )

            inline_text = (
                directed.gemini_inline_text if prov_name == "gemini" else directed.elevenlabs_text
            )

            prefix = "" if short_names else f"{script.scene_id}_"
            audio_path = output_dir / f"{prefix}{turn.turn_id}_{turn.character_id}.wav"
            meta_path = audio_path.with_suffix(".meta.json")
            cache_key = self.consistency.compute_turn_cache_key(
                profile=profile,
                provider=prov_name,
                model_id=resolved_model,
                text=inline_text,
                emotion=turn.emotion,
                delivery=turn.delivery,
                intensity=turn.intensity,
            )

            if enable_cache and not dry_run and self.consistency.is_cache_valid(audio_path, meta_path, cache_key):
                meta = json.loads(meta_path.read_text(encoding="utf-8"))
                results.append(
                    VoiceGenerationResult(
                        success=True,
                        provider=prov_name,
                        model=resolved_model,
                        voice_id=voice_id,
                        turn_id=turn.turn_id,
                        character_id=turn.character_id,
                        output_path=audio_path,
                        dry_run=False,
                        cached=True,
                        duration_sec=meta.get("duration_sec"),
                        sample_rate=meta.get("sample_rate", sample_rate),
                        metadata=meta,
                    )
                )
                if on_result:
                    on_result(results[-1])
                continue

            if not dry_run and usage_guard is not None:
                usage_guard.check_can_request(planned_requests=1)

            provider_prompt = (
                directed.gemini_style_prompt if prov_name == "gemini" else directed.performance_direction
            )

            req = VoiceGenerationRequest(
                turn_id=turn.turn_id,
                character_id=turn.character_id,
                dialogue_text=turn.text,
                performance_direction=directed.performance_direction,
                provider_prompt=provider_prompt,
                provider_voice_id=voice_id,
                language=script.language or profile.language,
                emotion=turn.emotion,
                delivery=turn.delivery,
                intensity=turn.intensity,
                sample_rate=sample_rate,
                output_path=audio_path,
                model_id=resolved_model,
                inline_tagged_text=inline_text,
                voice_settings=profile.get_provider_settings(prov_name),
                dry_run=dry_run,
            )

            result = provider.generate(req)
            if not dry_run and usage_guard is not None:
                usage_guard.record_request(
                    provider=prov_name,
                    model=result.model,
                    turn_id=turn.turn_id,
                    success=result.success,
                    error=result.error,
                )

            if result.success and not dry_run and result.output_path is not None:
                meta_payload = {
                    "scene_id": script.scene_id,
                    "episode_id": script.episode_id,
                    "turn_id": turn.turn_id,
                    "character_id": turn.character_id,
                    "provider": prov_name,
                    "model": result.model,
                    "voice_id": voice_id,
                    "voice_fingerprint": self.consistency.compute_fingerprint(profile, prov_name),
                    "cache_key": cache_key,
                    "emotion": turn.emotion,
                    "delivery": turn.delivery,
                    "intensity": turn.intensity,
                    "pause_before_ms": turn.pause_before_ms,
                    "pause_after_ms": turn.pause_after_ms,
                    "duration_sec": result.duration_sec,
                    "sample_rate": result.sample_rate or sample_rate,
                    "performance_direction": directed.performance_direction,
                    "text": turn.text,
                    "catatan": turn.catatan,
                    "audio_sha256": hashlib.sha256(result.output_path.read_bytes()).hexdigest(),
                }
                meta_path.write_text(json.dumps(meta_payload, indent=2, ensure_ascii=False), encoding="utf-8")
                result.metadata = meta_payload

            results.append(result)
            if on_result and result.success and not dry_run:
                on_result(result)

        return results
