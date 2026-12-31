"""Tests for ProviderFactory, Free Tier safeguards, and missing API key handling."""

from pathlib import Path

import pytest

from voice_engine.base_provider import (
    AuthenticationError,
    FreeTierViolationError,
    VoiceGenerationRequest,
)
from voice_engine.config_manager import find_project_root, load_voice_config
from voice_engine.provider_factory import ProviderFactory


def test_provider_factory_selects_correct_providers():
    config = load_voice_config(find_project_root())
    gem = ProviderFactory.create("gemini", config)
    elv = ProviderFactory.create("elevenlabs", config)
    assert gem.provider_name == "gemini"
    assert elv.provider_name == "elevenlabs"

    with pytest.raises(ValueError):
        ProviderFactory.create("unknown_provider", config)


def test_missing_api_keys_handled_safely(monkeypatch):
    config = load_voice_config(find_project_root())
    # setelah load, karena pemuat config mengisi ulang kunci dari .env
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("ELEVENLABS_API_KEY", raising=False)
    gem = ProviderFactory.create("gemini", config)
    elv = ProviderFactory.create("elevenlabs", config)

    gem_info = gem.inspect(verify_remote=False)
    elv_info = elv.inspect(verify_remote=False)
    assert gem_info.configured is False
    assert elv_info.configured is False

    req = VoiceGenerationRequest(
        turn_id="turn_001",
        character_id="bimo",
        dialogue_text="Halo!",
        performance_direction="Cheerful",
        provider_prompt="Cheerful",
        provider_voice_id="Puck",
        output_path=Path("out.wav"),
        dry_run=False,
    )
    with pytest.raises(AuthenticationError):
        gem.generate(req)
    with pytest.raises(AuthenticationError):
        elv.generate(req)


def test_free_tier_blocks_unverified_paid_model(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "AIzaSyFakeTestKeyForUnitTest123456")
    config = load_voice_config(find_project_root())
    config["free_tier_only"] = True
    gem = ProviderFactory.create("gemini", config)

    req = VoiceGenerationRequest(
        turn_id="turn_001",
        character_id="bimo",
        dialogue_text="Halo!",
        performance_direction="Cheerful",
        provider_prompt="Cheerful",
        provider_voice_id="Puck",
        model_id="some-paid-only-model",
        output_path=Path("out.wav"),
        dry_run=False,
    )
    with pytest.raises(FreeTierViolationError):
        gem.generate(req)


def test_dry_run_never_calls_external_api(monkeypatch):
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    config = load_voice_config(find_project_root())
    gem = ProviderFactory.create("gemini", config)

    req = VoiceGenerationRequest(
        turn_id="turn_001",
        character_id="bimo",
        dialogue_text="Tes dry run.",
        performance_direction="Cheerful",
        provider_prompt="Cheerful",
        provider_voice_id="Puck",
        output_path=Path("out.wav"),
        dry_run=True,
    )
    res = gem.generate(req)
    assert res.success is True
    assert res.dry_run is True
