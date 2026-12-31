"""Emotion and delivery style validation and mapping."""

from __future__ import annotations

from dataclasses import dataclass


SUPPORTED_EMOTIONS: dict[str, str] = {
    "happy": "bright, cheerful, upbeat energy",
    "excited": "high-energy, enthusiastic, rapid lively inflection",
    "sad": "somber, heavy, softer downward cadence",
    "angry": "sharp, tense, forceful vocal attack",
    "confused": "hesitant, questioning upward pitch, bewildered",
    "surprised": "sudden startled gasp-like lift, wide pitch jump",
    "nervous": "jittery, slightly rushed, anxious comic tension",
    "scared": "trembling, breathless, panicked urgency",
    "sarcastic": "dry, deadpan, ironic emphasis",
    "curious": "engaged, inquisitive, leaning-in tone",
    "embarrassed": "flustered, sheepish, awkward hesitation",
    "disappointed": "deflated, flat sighing resignation",
    "frustrated": "exasperated, tight, annoyed cadence",
    "relieved": "exhaled, relaxed, warm release of tension",
    "confident": "assured, steady, bold projection",
    "mischievous": "playful, sly, teasing grin in the voice",
}

SUPPORTED_DELIVERIES: dict[str, str] = {
    "cartoon_exaggerated": "highly animated cartoon exaggeration with big pitch swings and comedic timing",
    "funny": "lighthearted comedic delivery with punchy timing",
    "playful": "bouncy, teasing, fun-loving rhythm",
    "energetic": "brisk, lively, punchy projection",
    "dramatic": "theatrical, heightened stakes, deliberate pauses",
    "sarcastic": "dry, deadpan, understated irony",
    "relaxed": "casual, easygoing, natural conversational flow",
    "serious": "grounded, steady, earnest tone",
    "whispering": "soft, hushed, close-mic secretive tone",
    "shouting": "loud, urgent, projected exclamation",
    "crying": "quivering, emotional, tearful cadence",
    "laughing": "chuckling, amused, breathy laughter",
    "nervous": "stammering, uneasy, fast anxious pacing",
    "robotic_character": "mechanical, clipped, even-paced character voice",
    "cinematic_narration": "warm, resonant, engaging storyteller narration",
}


class EmotionValidationError(ValueError):
    """Raised when an unsupported emotion, delivery, or intensity is provided."""


@dataclass(frozen=True)
class EmotionProfile:
    emotion: str
    delivery: str
    intensity: float
    emotion_cue: str
    delivery_cue: str
    intensity_label: str


class EmotionController:
    """Validates and translates emotion, delivery, and intensity values."""

    @staticmethod
    def validate_emotion(emotion: str) -> str:
        normalized = emotion.strip().lower()
        if normalized not in SUPPORTED_EMOTIONS:
            raise EmotionValidationError(
                f"Unsupported emotion '{emotion}'. Supported: {sorted(SUPPORTED_EMOTIONS.keys())}"
            )
        return normalized

    @staticmethod
    def validate_delivery(delivery: str) -> str:
        normalized = delivery.strip().lower()
        if normalized not in SUPPORTED_DELIVERIES:
            raise EmotionValidationError(
                f"Unsupported delivery '{delivery}'. Supported: {sorted(SUPPORTED_DELIVERIES.keys())}"
            )
        return normalized

    @staticmethod
    def validate_intensity(intensity: float) -> float:
        try:
            val = float(intensity)
        except (TypeError, ValueError) as exc:
            raise EmotionValidationError(f"Invalid intensity '{intensity}': must be a number.") from exc
        if not 0.0 <= val <= 1.0:
            raise EmotionValidationError(f"Intensity {val} out of range [0.0, 1.0].")
        return val

    @staticmethod
    def intensity_to_label(intensity: float) -> str:
        if intensity < 0.35:
            return "subtle"
        if intensity < 0.7:
            return "moderate"
        if intensity < 0.9:
            return "strong"
        return "maximum"

    def build_profile(self, emotion: str, delivery: str, intensity: float = 0.7) -> EmotionProfile:
        emo = self.validate_emotion(emotion)
        deliv = self.validate_delivery(delivery)
        inten = self.validate_intensity(intensity)
        return EmotionProfile(
            emotion=emo,
            delivery=deliv,
            intensity=inten,
            emotion_cue=SUPPORTED_EMOTIONS[emo],
            delivery_cue=SUPPORTED_DELIVERIES[deliv],
            intensity_label=self.intensity_to_label(inten),
        )
