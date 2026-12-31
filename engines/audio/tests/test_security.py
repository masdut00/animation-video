"""Tests for UsageGuard limits and credential redaction."""

from pathlib import Path

import pytest

from voice_engine.base_provider import FreeTierViolationError, redact_secret, sanitize_text_for_logs
from voice_engine.config_manager import UsageGuard, find_project_root, load_voice_config
from voice_engine.provider_factory import ProviderFactory


def test_usage_limit_enforcement(tmp_path: Path):
    state_file = tmp_path / "usage.json"
    guard = UsageGuard(state_path=state_file, max_requests_per_session=2, free_tier_only=True)

    guard.check_can_request(1)
    guard.record_request("gemini", "gemini-3.8-flash-tts", "turn_001", True)
    guard.check_can_request(1)
    guard.record_request("gemini", "gemini-3.8-flash-tts", "turn_002", True)

    with pytest.raises(FreeTierViolationError):
        guard.check_can_request(1)


def test_credentials_not_exposed_in_logs_or_inspection(monkeypatch):
    fake_gemini_key = "AIzaSySuperSecretUnitTestKey9999"
    fake_eleven_key = "sk_super_secret_elevenlabs_key_8888"
    monkeypatch.setenv("GEMINI_API_KEY", fake_gemini_key)
    monkeypatch.setenv("ELEVENLABS_API_KEY", fake_eleven_key)

    config = load_voice_config(find_project_root())
    gem_info = ProviderFactory.create("gemini", config).inspect(verify_remote=False)
    elv_info = ProviderFactory.create("elevenlabs", config).inspect(verify_remote=False)

    assert fake_gemini_key not in gem_info.api_key_masked
    assert fake_eleven_key not in elv_info.api_key_masked
    assert redact_secret(fake_gemini_key) == "AIza...9999"

    raw_err = f"Auth failed for key={fake_gemini_key}"
    sanitized = sanitize_text_for_logs(raw_err, [fake_gemini_key])
    assert fake_gemini_key not in sanitized
