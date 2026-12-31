"""Advanced Voice Director: converts dialogue & character data into acting directions."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Iterable

from .character_registry import CharacterProfile
from .emotion_controller import EmotionController, EmotionProfile
from .pronunciation_manager import PronunciationManager


@dataclass(frozen=True)
class DirectedPerformance:
    """Complete voice acting direction for a single dialogue turn."""

    character_id: str
    dialogue_text: str  # Always preserved verbatim
    emotion_profile: EmotionProfile
    performance_direction: str
    gemini_style_prompt: str
    gemini_inline_text: str
    elevenlabs_text: str
    elevenlabs_supports_tags: bool


# Tanda audio ElevenLabs: hanya hal yang terdengar, ditulis dalam bahasa Inggris.
DELIVERY_TAGS = {
    "cartoon_exaggerated": "[exaggerated cartoon voice]",
    "funny": "[amused]",
    "playful": "[playfully]",
    "energetic": "[energetic]",
    "dramatic": "[dramatically]",
    "sarcastic": "[sarcastic]",
    "serious": "[serious tone]",
    "whispering": "[whispers]",
    "shouting": "[shouting]",
    "crying": "[crying]",
    "laughing": "[laughs]",
    "nervous": "[nervous]",
    "robotic_character": "[robotic monotone voice]",
    "cinematic_narration": "[warm storytelling voice]",
}
EMOTION_TAGS = {
    "happy": "[happy]",
    "excited": "[excited]",
    "sad": "[sad]",
    "angry": "[angry]",
    "confused": "[confused]",
    "surprised": "[surprised]",
    "nervous": "[nervous]",
    "scared": "[scared]",
    "sarcastic": "[sarcastic]",
    "curious": "[curious]",
    "embarrassed": "[sheepishly]",
    "disappointed": "[disappointed]",
    "frustrated": "[frustrated]",
    "relieved": "[relieved]",
    "confident": "[confidently]",
    "mischievous": "[mischievously]",
}


class VoiceDirector:
    """Transforms simple dialogue specs into detailed cartoon voice acting directions."""

    def __init__(
        self,
        emotion_controller: EmotionController | None = None,
        pronunciation_manager: PronunciationManager | None = None,
    ) -> None:
        self.emotion_controller = emotion_controller or EmotionController()
        self.pronunciation_manager = pronunciation_manager or PronunciationManager()

    def direct(
        self,
        profile: CharacterProfile,
        dialogue_text: str,
        emotion: str | None = None,
        delivery: str | None = None,
        intensity: float = 0.75,
        emphasis_words: Iterable[str] | None = None,
        context: str | None = None,
        pause_before_ms: int = 0,
        pause_after_ms: int = 0,
        elevenlabs_model_id: str = "eleven_v4",
        audio_tag_models: Iterable[str] = ("eleven_v4", "eleven_v3"),
    ) -> DirectedPerformance:
        """Build performance directions while preserving dialogue_text verbatim."""
        if not dialogue_text or not dialogue_text.strip():
            raise ValueError("dialogue_text must not be empty.")

        emo_profile = self.emotion_controller.build_profile(
            emotion=emotion or profile.default_emotion,
            delivery=delivery or profile.default_delivery,
            intensity=intensity,
        )

        pron_notes = self.pronunciation_manager.build_guidance(
            profile=profile,
            emphasis_words=emphasis_words,
        )

        personality_str = ", ".join(profile.personality)
        direction_parts = [
            f"Perform as '{profile.display_name}' ({profile.character_role}): {profile.description}",
            f"Vocal identity: {profile.pitch_description}; timbre: {profile.timbre}; texture: {profile.vocal_texture}.",
            f"Personality traits: {personality_str}. Speaking style: {profile.speaking_style}.",
            (
                f"Emotion: {emo_profile.emotion} ({emo_profile.intensity_label}, {emo_profile.intensity:.2f}) "
                f"— {emo_profile.emotion_cue}."
            ),
            f"Delivery style: {emo_profile.delivery} — {emo_profile.delivery_cue}.",
            f"Pacing & pitch preference: rate={profile.speech_rate}, pitch={profile.pitch_preference}.",
        ]

        if context:
            direction_parts.append(f"Scene context: {context.strip()}.")

        if pause_before_ms > 0 or pause_after_ms > 0:
            direction_parts.append(
                f"Timing cues: pause_before={pause_before_ms}ms, pause_after={pause_after_ms}ms."
            )

        direction_parts.extend(pron_notes)
        performance_direction = " ".join(direction_parts)

        # Gemini TTS supports natural-language style metadata + inline tags (<short pause>, <laugh>, etc.)
        gemini_style_prefix = profile.get_provider_settings("gemini").get("style_prefix", "")
        gemini_style_prompt = (
            f"{gemini_style_prefix + '. ' if gemini_style_prefix else ''}"
            f"Speak in natural conversational Indonesian ({profile.language}). "
            f"Emotion: {emo_profile.emotion} ({emo_profile.intensity_label}), {emo_profile.emotion_cue}. "
            f"Delivery: {emo_profile.delivery_cue}. "
            f"Vocal tone: {profile.pitch_description}, {profile.timbre}."
        ).strip()

        gemini_inline_text = self._apply_gemini_inline_cues(
            dialogue_text=dialogue_text,
            delivery=emo_profile.delivery,
            emotion=emo_profile.emotion,
        )

        # model tanpa dukungan tanda akan membacanya keras-keras
        supports_tags = elevenlabs_model_id.strip() in audio_tag_models
        elevenlabs_text = (
            self._apply_elevenlabs_audio_tags(dialogue_text, emo_profile.delivery, emo_profile.emotion)
            if supports_tags
            else dialogue_text
        )

        return DirectedPerformance(
            character_id=profile.character_id,
            dialogue_text=dialogue_text,
            emotion_profile=emo_profile,
            performance_direction=performance_direction,
            gemini_style_prompt=gemini_style_prompt,
            gemini_inline_text=gemini_inline_text,
            elevenlabs_text=elevenlabs_text,
            elevenlabs_supports_tags=supports_tags,
        )

    @staticmethod
    def _apply_gemini_inline_cues(dialogue_text: str, delivery: str, emotion: str) -> str:
        """Keep verbatim words intact; optionally add non-verbal Gemini tags if appropriate."""
        # Preserve original wording strictly; only convert ellipsis pauses if helpful
        if delivery == "whispering":
            return f"<whisper> {dialogue_text}"
        if delivery == "laughing":
            return f"<laugh> {dialogue_text}"
        return dialogue_text

    @staticmethod
    def _apply_elevenlabs_audio_tags(dialogue_text: str, delivery: str, emotion: str) -> str:
        """Prefix at most one delivery tag and one emotion tag; dialogue words stay verbatim."""
        tags = dict.fromkeys(t for t in (DELIVERY_TAGS.get(delivery), EMOTION_TAGS.get(emotion)) if t)
        return " ".join([*tags, dialogue_text])
