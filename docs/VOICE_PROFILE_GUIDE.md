# Voice Profile Guide

Character profiles are **100% data-driven**. Adding a new character requires creating a single `.json` file in `engines/audio/voice_profiles/characters/`—no Python code changes are needed.

## 1. Creating a New Character

1. Copy an existing profile (such as `bimo.json` or `raka.json`) to `engines/audio/voice_profiles/characters/<character_id>.json`.
2. Ensure `character_id` is unique, lowercase `snake_case` (matching `^[a-z0-9_]+$`), and matches your dialogue scripts.
3. Fill in all required fields defined in `engines/audio/voice_profiles/schema/character_profile.schema.json`.
4. Verify discovery by running:
   ```powershell
   .\.venv\Scripts\python.exe engines/audio/scripts/list_characters.py
   ```

## 2. Maintaining Voice Identity Across Episodes

- Keep `provider_voice_id`, `voice_name`, `pitch_description`, `timbre`, `vocal_texture`, `speaking_style`, and `provider_overrides` stable once a character is finalized.
- `VoiceConsistencyManager` computes a deterministic `voice_fingerprint` from these fields and stores it in each turn's `.meta.json`.
- If you intentionally change a character's voice settings, the fingerprint and cache key update automatically so affected turns can be regenerated cleanly.

## 3. Indonesian Cartoon Personality & Style Tips

- Use `accent` and `pronunciation_notes` to guide natural spoken Indonesian (e.g., casual Jakarta conversational rhythm, avoiding stiff news-anchor phrasing).
- Use `vocabulary_preferences` and `slang_preferences` to document how the character speaks in scripts (`gue`, `banget`, `udah`, `sih`).
- Set `default_emotion` and `default_delivery` to match the character's baseline personality; dialogue turns can override these per line.
