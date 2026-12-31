# Voice Provider Comparison — Gemini vs ElevenLabs

## 1. Feature & Constraint Matrix

| Feature | Google Gemini TTS (Primary) | ElevenLabs (Optional Comparison) |
| :--- | :--- | :--- |
| **Configured Models** | `gemini-3.8-flash-tts`, `gemini-3.8-flash-lite-tts` | `eleven_v3`, `eleven_multilingual_v2` |
| **Indonesian Support** | Yes (`id-ID`, natural conversational prompting) | Yes (`eleven_v3` & `eleven_multilingual_v2`) |
| **Emotion / Acting Direction** | Natural-language `speech_metadata` style + inline tags (`<laugh>`, `<whisper>`, `<short pause>`) | `voice_settings` (stability, similarity, style) + inline audio tags on `eleven_v3` (`[laughs]`, `[whispers]`, `[sarcastically]`) |
| **Free Tier Considerations** | Free Tier available on AI Studio with strict RPM/RPD/TPM limits (exact remaining quota is not exposed locally) | Free plan provides limited monthly character credits; some voices/formats may be restricted |
| **Output Location** | `output/audio/gemini/<scene_id>/` | `output/audio/elevenlabs/<scene_id>/` |

## 2. Benchmark Methodology

To compare both providers fairly on `production/audio_tests/sample_dialogue.json` (Bimo, Raka, Narrator):

1. First run a dry-run to inspect prompts for both providers:
   ```powershell
   .\.venv\Scripts\python.exe engines/audio/scripts/compare_providers.py --dry-run
   ```
2. Only when explicitly ready to spend free-tier/free-plan requests, run:
   ```powershell
   .\.venv\Scripts\python.exe engines/audio/scripts/compare_providers.py --confirm-elevenlabs
   ```
3. Evaluate both outputs side-by-side on:
   - Naturalness & Indonesian pronunciation (slang like *gue*, *udah*, *banget*)
   - Cartoon expressiveness & comedic timing
   - Character voice distinction & consistency
   - Technical audio quality (`validate_audio.py`)

*Note: No provider is declared superior until actual generated audio is produced and evaluated.*
