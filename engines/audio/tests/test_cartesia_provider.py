"""Tests for the Cartesia provider; all HTTP is faked."""

import io
import json
import struct
import wave
from dataclasses import replace

import httpx
import pytest

from voice_engine.base_provider import (
    AuthenticationError,
    ProviderError,
    QuotaExhaustedError,
    VoiceGenerationRequest,
)
from voice_engine.character_registry import CharacterRegistry
from voice_engine.config_manager import find_project_root, load_voice_config
from voice_engine.provider_factory import ProviderFactory

KEY = "sk_car_fake_unit_test_key_1234"


def _wav_bytes(frames=2400, streaming_header=False):
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(24000)
        wf.writeframes(b"\x00\x00" * frames)
    data = bytearray(buf.getvalue())
    if streaming_header:  # size unknown while streaming
        data[40:44] = struct.pack("<I", 0xFFFFFFFF)
    return bytes(data)


class FakePost:
    def __init__(self):
        self.status = 200
        self.content = _wav_bytes()
        self.last = None

    def __call__(self, url, headers, json, timeout):
        self.last = (url, headers, json)
        return httpx.Response(self.status, content=self.content)


@pytest.fixture
def fake_post(monkeypatch):
    fake = FakePost()
    monkeypatch.setattr(httpx, "post", fake)
    return fake


@pytest.fixture
def provider(monkeypatch):
    config = load_voice_config(find_project_root())
    # setelah load, karena pemuat config mengisi ulang kunci dari .env
    monkeypatch.setenv("CARTESIA_API_KEY", KEY)
    monkeypatch.delenv("CARTESIA_MODEL_ID", raising=False)
    return ProviderFactory.create("cartesia", config)


@pytest.fixture
def req(tmp_path):
    return VoiceGenerationRequest(
        turn_id="turn_001",
        character_id="raka",
        dialogue_text="Halo!",
        performance_direction="Cheerful",
        provider_prompt="Cheerful",
        provider_voice_id="voice-123",
        inline_tagged_text="[laughs] Halo!",
        voice_settings={"voice_id": "voice-123", "emotion": "happy"},
        output_path=tmp_path / "out.wav",
    )


def test_request_shape(fake_post, provider, req):
    provider.generate(req)
    url, headers, body = fake_post.last
    assert url == "https://api.cartesia.ai/tts/bytes"
    assert headers == {"Authorization": f"Bearer {KEY}", "Cartesia-Version": "2026-08-14"}
    assert body == {
        "model_id": "sonic-3.6",
        "transcript": "Halo!",
        "voice": {"id": "voice-123"},
        "language": "id",
        "output_format": {"container": "wav", "encoding": "pcm_s16le", "sample_rate": 24000},
    }
    assert "emotion" not in body.get("generation_config", {})  # tag emosi hanya untuk bahasa Inggris


def test_streaming_wav_header_is_rewritten(fake_post, provider, req):
    fake_post.content = _wav_bytes(frames=12000, streaming_header=True)
    result = provider.generate(req)
    assert result.duration_sec == pytest.approx(0.5)
    with wave.open(str(req.output_path), "rb") as wf:
        assert wf.getnframes() == 12000


def test_non_wav_response_writes_nothing(fake_post, provider, req):
    fake_post.content = b"<html>oops</html>"
    with pytest.raises(ProviderError):
        provider.generate(req)
    assert not req.output_path.exists()


@pytest.mark.parametrize("status", [402, 429])
def test_http_402_and_429_raise_quota_exhausted(fake_post, provider, req, status):
    fake_post.status = status
    fake_post.content = b"limit"
    with pytest.raises(QuotaExhaustedError):
        provider.generate(req)


def test_http_401_raises_authentication_error_without_leaking_key(fake_post, provider, req):
    fake_post.status = 401
    fake_post.content = f"invalid key {KEY}".encode()
    with pytest.raises(AuthenticationError) as exc:
        provider.generate(req)
    assert KEY not in str(exc.value)
    assert KEY not in provider.inspect().api_key_masked


def test_network_error_becomes_provider_error(monkeypatch, provider, req):
    def boom(*args, **kwargs):
        raise httpx.ConnectError("no route")

    monkeypatch.setattr(httpx, "post", boom)
    with pytest.raises(ProviderError):
        provider.generate(req)


def test_missing_key(monkeypatch, fake_post, provider, req):
    monkeypatch.delenv("CARTESIA_API_KEY")
    assert provider.inspect().configured is False
    with pytest.raises(AuthenticationError):
        provider.generate(req)
    assert fake_post.last is None


def test_dry_run_never_calls_http(monkeypatch, fake_post, provider, req):
    monkeypatch.delenv("CARTESIA_API_KEY")
    result = provider.generate(replace(req, dry_run=True))
    assert result.success and result.dry_run
    assert fake_post.last is None


def test_profile_without_cartesia_override_is_rejected(fake_post, provider, req):
    root = find_project_root()
    profiles = root / "engines/audio/voice_profiles"
    registry = CharacterRegistry(profiles / "characters", profiles / "schema/character_profile.schema.json")
    profile = replace(registry.get("raka"), provider_overrides={})
    voice_id = profile.get_provider_voice_id("cartesia")  # must not fall back to another provider's voice
    with pytest.raises(ProviderError, match="raka"):
        provider.generate(replace(req, provider_voice_id=voice_id))
    assert fake_post.last is None


def test_profile_cartesia_override_is_used_and_allowed_by_schema(tmp_path):
    root = find_project_root() / "engines/audio/voice_profiles"
    data = json.loads((root / "characters/raka.json").read_text(encoding="utf-8"))
    data["provider"] = "cartesia"
    data["provider_overrides"]["cartesia"] = {"voice_id": "voice-123"}
    (tmp_path / "raka.json").write_text(json.dumps(data), encoding="utf-8")
    registry = CharacterRegistry(tmp_path, root / "schema/character_profile.schema.json")
    assert registry.get("raka").get_provider_voice_id("cartesia") == "voice-123"
