# Voice Generation Guide (Windows PowerShell)

## 1. Environment Setup

Create and activate the virtual environment (or call `.venv\Scripts\python.exe` directly):

```powershell
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

Install FFmpeg (required for BGM/SFX mixing and MP3 export):

```powershell
winget install Gyan.FFmpeg
```
Restart PowerShell after installing FFmpeg so `ffmpeg` and `ffprobe` are available on `PATH`.

## 2. Environment Variables & Gemini Free Tier Config

1. Copy `.env.example` to `.env`:
   ```powershell
   Copy-Item .env.example .env
   ```
2. Set `GEMINI_API_KEY` in `.env` (never commit `.env` to Git).
3. Keep `FREE_TIER_ONLY=true` and `GEMINI_TTS_MODEL=gemini-3.8-flash-tts` (or `gemini-3.8-flash-lite-tts`).
4. Review `config/voice_config.yaml` (`max_requests_per_session: 10`, `sample_rate: 24000`).

## 3. Inspecting Providers & Running Dry-Run

Inspect configuration without making API calls:
```powershell
.\.venv\Scripts\python.exe engines/audio/scripts/inspect_provider.py --provider all
```

Verify Gemini account model listing (read-only metadata, no audio generated):
```powershell
.\.venv\Scripts\python.exe engines/audio/scripts/inspect_provider.py --provider gemini --verify-remote
```

Run a dry-run on the Indonesian benchmark script (0 API calls):
```powershell
.\.venv\Scripts\python.exe engines/audio/scripts/generate_voice.py --dry-run --input production/audio_tests/sample_dialogue.json
```

## 4. Generating, Validating, and Mixing Audio

Generate audio with Gemini (primary provider) and mix into a scene master WAV:
```powershell
.\.venv\Scripts\python.exe engines/audio/scripts/generate_voice.py --provider gemini --input production/audio_tests/sample_dialogue.json --mix
```

Regenerate a single turn (uses cache for unchanged turns):
```powershell
.\.venv\Scripts\python.exe engines/audio/scripts/generate_voice.py --provider gemini --input production/audio_tests/sample_dialogue.json --turn turn_002 --no-cache
```

Validate generated WAV files:
```powershell
.\.venv\Scripts\python.exe engines/audio/scripts/validate_audio.py --input output/audio/gemini/
```
