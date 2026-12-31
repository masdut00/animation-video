"""Pytest configuration for AI Animation Studio voice engine tests."""

import sys
from pathlib import Path

import pytest

AUDIO_ENGINE_ROOT = Path(__file__).resolve().parents[1]
if str(AUDIO_ENGINE_ROOT) not in sys.path:
    sys.path.insert(0, str(AUDIO_ENGINE_ROOT))


@pytest.fixture(autouse=True)
def tanpa_env_pemilik(monkeypatch):
    """Test tidak boleh membaca .env atau mewarisi pengaturan suara dari mesin ini."""
    monkeypatch.setattr("voice_engine.config_manager.load_dotenv", lambda *a, **k: None)
    for nama in (
        "DEFAULT_TTS_PROVIDER", "FREE_TIER_ONLY", "ELEVENLABS_MODEL_ID", "GEMINI_TTS_MODEL",
        "ELEVENLABS_API_KEY", "GEMINI_API_KEY",
    ):
        monkeypatch.delenv(nama, raising=False)
