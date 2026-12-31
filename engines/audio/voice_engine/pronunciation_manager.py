"""Pronunciation, Indonesian conversational cues, and emphasis guidance."""

from __future__ import annotations

from typing import Iterable

from .character_registry import CharacterProfile


class PronunciationManager:
    """Builds non-destructive pronunciation and emphasis instructions.

    Never alters the user's original dialogue text.
    """

    DEFAULT_INDONESIAN_GUIDANCE = (
        "Pronounce Indonesian words naturally as everyday spoken conversation "
        "(avoid stiff textbook or robotic news-anchor cadence)."
    )

    def build_guidance(
        self,
        profile: CharacterProfile,
        emphasis_words: Iterable[str] | None = None,
    ) -> list[str]:
        """Return structured pronunciation and emphasis notes."""
        notes: list[str] = []

        if profile.language.lower().startswith("id"):
            notes.append(self.DEFAULT_INDONESIAN_GUIDANCE)

        if profile.accent:
            notes.append(f"Accent/diction: {profile.accent}.")

        for note in profile.pronunciation_notes:
            cleaned = note.strip()
            if cleaned:
                notes.append(cleaned)

        words = [w.strip() for w in (emphasis_words or []) if w and w.strip()]
        if words:
            quoted = ", ".join(f"'{w}'" for w in words)
            notes.append(f"Emphasize the words: {quoted}.")

        return notes
