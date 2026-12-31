"""Argumen generate_voice.py yang dipakai server MCP. SDK selalu dipalsukan."""

import hashlib
import json
import os
import shutil
import sys
from pathlib import Path

import dotenv
import pytest

from test_elevenlabs import ROOT, panggilan  # noqa: F401

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import generate_voice
from voice_engine import config_manager
from voice_engine.base_provider import QuotaExhaustedError

DOTENV_ASLI = dotenv.load_dotenv


@pytest.fixture
def akar(tmp_path, monkeypatch):
    """Root proyek tiruan dengan .env sungguhan berisi model lama."""
    for nama in ("config/voice_config.yaml", "engines/audio/voice_profiles/schema/character_profile.schema.json"):
        (tmp_path / nama).parent.mkdir(parents=True, exist_ok=True)
        shutil.copy(ROOT / nama, tmp_path / nama)
    (tmp_path / ".env").write_text("ELEVENLABS_MODEL_ID=eleven_v3\n", encoding="utf-8")
    monkeypatch.setattr(config_manager, "load_dotenv", DOTENV_ASLI)
    # dicatat dulu supaya nilai dari .env tiruan dibuang lagi sesudah test
    monkeypatch.setenv("ELEVENLABS_MODEL_ID", "-")
    monkeypatch.delenv("ELEVENLABS_MODEL_ID")
    monkeypatch.setattr(generate_voice, "find_project_root", lambda: tmp_path)
    return tmp_path


def test_environment_wins_over_dotenv(akar, monkeypatch):
    config_manager.load_voice_config(akar)
    assert os.environ["ELEVENLABS_MODEL_ID"] == "eleven_v3"
    monkeypatch.setenv("ELEVENLABS_MODEL_ID", "eleven_v4")
    config_manager.load_voice_config(akar)
    assert os.environ["ELEVENLABS_MODEL_ID"] == "eleven_v4"


def test_mcp_arguments(akar, monkeypatch, panggilan, capsys):  # noqa: F811
    profil = akar / "profil suara é"
    profil.mkdir()
    shutil.copy(ROOT / "engines/audio/voice_profiles/characters/raka.json", profil / "cerita__raka.json")
    naskah = akar / "dialog.json"
    naskah.write_text(json.dumps({"scene_id": "s", "dialogues": [
        {"turn_id": t, "character_id": "raka", "text": "Halo.", "catatan": {"teks": "Halo é.", "n": 0.35}}
        for t in ("a01-s01", "a01-s02")]}), encoding="utf-8")
    keluar = akar / "hasil"
    monkeypatch.setattr(sys, "argv", [
        "generate_voice.py", "--provider", "elevenlabs", "--model", "eleven_v4", "--no-qc",
        "--input", str(naskah), "--profiles-dir", str(profil), "--output-dir", str(keluar)])

    assert generate_voice.main() == 0

    assert [p["model_id"] for p in panggilan] == ["eleven_v4", "eleven_v4"]
    baris = capsys.readouterr().out.splitlines()
    assert [b for b in baris if b.startswith("@@")] == [
        "@@MODEL_ENV eleven_v3", "@@SELESAI a01-s01", "@@SELESAI a01-s02"]
    # nama pendek: path Windows dibatasi 260 huruf
    meta = json.loads((keluar / "a01-s02_raka.meta.json").read_text(encoding="utf-8"))
    assert meta["catatan"] == {"teks": "Halo é.", "n": 0.35}
    assert meta["audio_sha256"] == hashlib.sha256((keluar / "a01-s02_raka.wav").read_bytes()).hexdigest()


def test_finished_turns_are_announced_before_a_later_failure(akar, monkeypatch, panggilan, capsys):  # noqa: F811
    klien = sys.modules["elevenlabs.client"].ElevenLabs

    class Kuota(klien):
        def __init__(self, api_key):
            super().__init__(api_key)
            asli = self.text_to_speech.convert

            def sekali(**kw):
                if panggilan:
                    raise RuntimeError("quota_exceeded")
                return asli(**kw)

            self.text_to_speech.convert = sekali

    monkeypatch.setattr(sys.modules["elevenlabs.client"], "ElevenLabs", Kuota)
    naskah = akar / "dialog.json"
    naskah.write_text(json.dumps({"scene_id": "s", "dialogues": [
        {"turn_id": t, "character_id": "raka", "text": "Halo."} for t in ("a01-s01", "a01-s02")]}), encoding="utf-8")
    monkeypatch.setattr(sys, "argv", [
        "generate_voice.py", "--no-qc", "--input", str(naskah), "--output-dir", str(akar / "hasil"),
        "--profiles-dir", str(ROOT / "engines/audio/voice_profiles/characters")])

    with pytest.raises(QuotaExhaustedError):
        generate_voice.main()

    assert [b for b in capsys.readouterr().out.splitlines() if b.startswith("@@SELESAI")] == ["@@SELESAI a01-s01"]
