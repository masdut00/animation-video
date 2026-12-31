# Voice Acting System — Architecture & Overview

The **AI Animation Studio Voice Acting System** (`engines/audio/voice_engine/`) transforms structured Indonesian dialogue scripts into expressive, character-consistent cartoon performances.

## 1. Architecture & Component Responsibilities

| Component | Module | Responsibility |
| :--- | :--- | :--- |
| **Character Registry** | `character_registry.py` | Auto-discovers JSON character profiles, validates against `character_profile.schema.json`, rejects duplicate IDs. |
| **Emotion Controller** | `emotion_controller.py` | Validates 16 supported emotions, 15 delivery styles, and intensity `[0.0, 1.0]`. |
| **Pronunciation Manager** | `pronunciation_manager.py` | Builds Indonesian conversational pronunciation and word-emphasis guidance without altering dialogue text. |
| **Voice Director** | `voice_director.py` | Combines character identity, emotion, delivery, context, and pauses into provider-specific acting directions. |
| **Voice Consistency** | `voice_consistency.py` | Computes deterministic SHA-256 voice identity fingerprints and per-turn cache keys. |
| **Dialogue Manager** | `dialogue_manager.py` | Validates dialogue JSON, preserves turn order, manages caching, and generates one WAV + `.meta.json` per turn. |
| **Provider Factory** | `provider_factory.py` | Instantiates `gemini` (primary) or `elevenlabs` (optional comparison) without automatic paid fallback. |
| **Gemini Provider** | `providers/gemini_provider.py` | Official `google-genai` SDK integration with `FREE_TIER_ONLY` guardrails and WAV wrapping. |
| **ElevenLabs Provider** | `providers/elevenlabs_provider.py` | Optional `elevenlabs` SDK integration supporting `eleven_v3` audio tags when explicitly requested. |
| **Audio Quality Control** | `audio_quality.py` | Validates WAV existence, decoding, duration, sample rate, peak level, clipping, and silence. |
| **Audio Mixer & Exporter** | `audio_mixer.py`, `audio_exporter.py` | Concatenates dialogue turns with pauses, normalizes loudness, mixes BGM/SFX (via FFmpeg), and exports WAV/MP3. |
| **Config & Usage Guard** | `config_manager.py` | Loads `config/voice_config.yaml` + `.env` and enforces `max_requests_per_session` in `config/usage_limits.json`. |

## 2. Data Flow

1. `DialogueManager` loads a dialogue JSON file (e.g., `production/audio_tests/sample_dialogue.json`).
2. Each `character_id` is resolved through `CharacterRegistry`.
3. `VoiceDirector` generates a `DirectedPerformance` while preserving the original `text` verbatim.
4. `VoiceConsistencyManager` checks whether a valid cached `.wav` + `.meta.json` already exists for the turn.
5. `UsageGuard` verifies that `session_requests + 1 <= max_requests_per_session`.
6. The selected provider (`GeminiVoiceProvider` by default) generates a 16-bit PCM WAV file.
7. `AudioQualityChecker` validates the generated WAV file.
8. Optional: `AudioMixer` assembles all turns with configured pauses into `output/audio/final/`.

## 3. Provider Strategy & Known Limitations

- **Primary Provider**: Google Gemini TTS (`gemini-3.8-flash-tts` / `gemini-3.8-flash-lite-tts` via `GEMINI_TTS_MODEL`), protected by `FREE_TIER_ONLY=true`.
- **Multi-Speaker Scalability**: Gemini TTS single-request multi-speaker support is limited; therefore, the studio generates each dialogue turn independently at the application level and assembles them in `AudioMixer`. This allows an **unlimited number of characters** per episode.
- **Secondary Provider**: ElevenLabs (`eleven_v3` / `eleven_multilingual_v2`) is strictly opt-in for explicit comparison tests so free-plan credits are never consumed accidentally.
- **FFmpeg Dependency**: Pure-Python WAV concatenation and QC work out of the box; BGM/SFX mixing and MP3 export require `ffmpeg` on `PATH`.
