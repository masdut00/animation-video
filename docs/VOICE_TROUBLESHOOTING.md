# Voice System Troubleshooting

## 1. Missing API Key (`AuthenticationError`)
- **Symptom**: `Missing GEMINI_API_KEY` or `Missing ELEVENLABS_API_KEY`.
- **Fix**: Ensure `.env` exists in `AI-ANIMATION-STUDIO/` and contains the key, or set `$env:GEMINI_API_KEY` in PowerShell. Run `inspect_provider.py` to confirm masked detection.

## 2. Model Unavailable or Blocked (`ModelUnavailableError` / `FreeTierViolationError`)
- **Symptom**: `Model '...' is not in free_tier_eligible_models` or `404 Not Found`.
- **Fix**: Verify `GEMINI_TTS_MODEL` in `.env` matches an eligible model in `config/voice_config.yaml` (`gemini-3.8-flash-tts` or `gemini-3.8-flash-lite-tts`), and run:
  ```powershell
  .\.venv\Scripts\python.exe engines/audio/scripts/inspect_provider.py --provider gemini --verify-remote
  ```

## 3. Quota Exceeded (`QuotaExhaustedError` / Session Limit)
- **Symptom**: `Gemini quota/rate limit reached` (HTTP 429 / `RESOURCE_EXHAUSTED`) or `Session request limit exceeded`.
- **Fix**: The system intentionally does **not** retry infinitely or switch to paid models. Wait for your Free Tier RPM/RPD window to reset, or use `--turn <turn_id>` with audio caching enabled to generate only missing turns.

## 4. Invalid Audio (`AudioQualityChecker` Failure)
- **Symptom**: `WAV decoding failed`, `Audio file is empty`, or `Audio appears nearly silent`.
- **Fix**: Re-run that specific turn with `--turn <turn_id> --no-cache`. Check `output/audio/<provider>/<scene_id>/<turn>.meta.json` for generation details.

## 5. FFmpeg Not Found
- **Symptom**: `FFmpeg is required to mix background music or sound effects` or `cannot export MP3`.
- **Fix**: Install FFmpeg on Windows PowerShell:
  ```powershell
  winget install Gyan.FFmpeg
  ```
  Then open a new PowerShell window so `PATH` refreshes.

## 6. ElevenLabs Voice ID or Plan Restrictions
- **Symptom**: `ElevenLabs authentication/plan error` or `voice not found`.
- **Fix**: Verify the `voice_id` in `provider_overrides.elevenlabs` inside the character JSON is accessible on your ElevenLabs plan, and confirm `ELEVENLABS_MODEL_ID` is supported.
