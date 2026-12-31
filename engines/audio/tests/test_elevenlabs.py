"""ElevenLabs sebagai penyedia utama. SDK selalu dipalsukan."""

import json
import re
import sys
import types

import pytest

from voice_engine import voice_director
from voice_engine.base_provider import ProviderError, VoiceGenerationRequest
from voice_engine.character_registry import CharacterRegistry
from voice_engine.config_manager import find_project_root, load_voice_config
from voice_engine.dialogue_manager import DialogueManager
from voice_engine.emotion_controller import SUPPORTED_DELIVERIES, SUPPORTED_EMOTIONS
from voice_engine.provider_factory import ProviderFactory
from voice_engine.voice_director import VoiceDirector

ROOT = find_project_root()
TEKS = "Hebat banget, Bim... udah, [ya] gitu aja?"


def registry(folder=None):
    return CharacterRegistry(
        profiles_dir=folder or ROOT / "engines/audio/voice_profiles/characters",
        schema_path=ROOT / "engines/audio/voice_profiles/schema/character_profile.schema.json",
    )


def arahkan(emosi, gaya, model="eleven_v4"):
    return VoiceDirector().direct(
        registry().get("raka"), TEKS, emotion=emosi, delivery=gaya, elevenlabs_model_id=model
    ).elevenlabs_text


def permintaan(tmp_path, **isi):
    dasar = dict(
        turn_id="turn_001", character_id="raka", dialogue_text=TEKS, performance_direction="-",
        provider_prompt="-", provider_voice_id="suara123", inline_tagged_text=f"[sarcastic] {TEKS}",
        voice_settings={"stability": 0.65, "similarity_boost": 0.8, "style": 0.35},
        output_path=tmp_path / "a.wav",
    )
    return VoiceGenerationRequest(**{**dasar, **isi})


@pytest.fixture
def panggilan(monkeypatch):
    """Ganti SDK ElevenLabs dengan perekam argumen."""
    rekaman = []

    class Palsu:
        def __init__(self, api_key):
            self.text_to_speech = types.SimpleNamespace(
                convert=lambda **kw: rekaman.append(kw) or iter([b"\x00\x00" * 2400])
            )

    modul = types.ModuleType("elevenlabs.client")
    modul.ElevenLabs = Palsu
    monkeypatch.setitem(sys.modules, "elevenlabs", types.ModuleType("elevenlabs"))
    monkeypatch.setitem(sys.modules, "elevenlabs.client", modul)
    monkeypatch.setenv("ELEVENLABS_API_KEY", "sk_palsu_untuk_test")
    return rekaman


def test_default_provider_is_elevenlabs():
    config = load_voice_config(ROOT)
    assert config["free_tier_only"] is False
    assert config["allow_paid_provider"] is True
    provider = ProviderFactory.create(None, config)
    assert provider.provider_name == "elevenlabs"
    assert provider.model_id == "eleven_v4"


def test_every_emotion_and_delivery_has_an_audio_tag():
    for emosi in SUPPORTED_EMOTIONS:
        assert arahkan(emosi, "relaxed").startswith("["), emosi
    for gaya in SUPPORTED_DELIVERIES:
        if gaya != "relaxed":
            satu = VoiceDirector._apply_elevenlabs_audio_tags(TEKS, gaya, "tak-ada")
            assert satu.startswith("["), gaya


def test_tags_only_prefix_text_and_words_stay_verbatim():
    for emosi in SUPPORTED_EMOTIONS:
        for gaya in SUPPORTED_DELIVERIES:
            hasil = arahkan(emosi, gaya)
            assert hasil.endswith(" " + TEKS), (emosi, gaya)
            awalan = hasil[: -len(TEKS)]
            tanda = re.findall(r"\[[A-Za-z ]+\] ", awalan)
            assert "".join(tanda) == awalan and 1 <= len(tanda) <= 2, (emosi, gaya, awalan)
            assert len(set(tanda)) == len(tanda), (emosi, gaya, awalan)
    # gaya dulu, lalu emosi
    assert arahkan("angry", "whispering") == f"[whispers] [angry] {TEKS}"


def test_v4_and_v3_get_tags_and_multilingual_v2_does_not():
    for model in ("eleven_v4", "eleven_v3"):
        assert arahkan("sad", "relaxed", model) == f"[sad] {TEKS}"
    assert arahkan("sad", "crying", "eleven_multilingual_v2") == TEKS


@pytest.mark.parametrize(
    "model, teks, pengaturan",
    [
        ("eleven_v4", f"[sarcastic] {TEKS}", {"stability", "similarity_boost"}),
        ("eleven_v3", f"[sarcastic] {TEKS}", {"stability", "style"}),
        ("eleven_multilingual_v2", TEKS, {"stability", "similarity_boost", "style"}),
    ],
)
def test_sent_text_follows_the_model_actually_sent(tmp_path, panggilan, model, teks, pengaturan):
    provider = ProviderFactory.create("elevenlabs", load_voice_config(ROOT))
    provider.generate(permintaan(tmp_path, model_id=model))
    kirim = panggilan[-1]
    assert (kirim["model_id"], kirim["voice_id"], kirim["text"]) == (model, "suara123", teks)
    assert set(kirim["voice_settings"]) == pengaturan
    kering = provider.generate(permintaan(tmp_path, model_id=model, dry_run=True))
    assert kering.metadata["text_sent"] == teks


@pytest.mark.parametrize("dry_run", [True, False])
def test_missing_voice_id_is_rejected(tmp_path, panggilan, dry_run):
    profil = json.loads((ROOT / "engines/audio/voice_profiles/characters/raka.json").read_text(encoding="utf-8"))
    profil.update(character_id="tanpa_suara", provider="gemini", provider_voice_id="Charon")
    del profil["provider_overrides"]["elevenlabs"]
    (tmp_path / "tanpa_suara.json").write_text(json.dumps(profil), encoding="utf-8")
    dm = DialogueManager(registry=registry(tmp_path))
    naskah = dm.validate_script_dict(
        {"scene_id": "s", "dialogues": [{"turn_id": "t", "character_id": "tanpa_suara", "text": TEKS}]}
    )
    provider = ProviderFactory.create("elevenlabs", load_voice_config(ROOT))
    with pytest.raises(ProviderError, match="tanpa_suara"):
        dm.process_script(script=naskah, provider=provider, output_dir=tmp_path / "out", dry_run=dry_run)
    assert panggilan == []


def test_all_library_characters_use_elevenlabs():
    reg = registry()
    berkas = sorted((ROOT / "library/characters").glob("*.json"))
    assert len(berkas) >= 4
    for f in berkas:
        suara = json.loads(f.read_text(encoding="utf-8"))["suara_bawaan"]
        assert suara["penyedia"] == "elevenlabs", f.name
        profil = reg.get(suara["profil"])
        assert profil.provider == "elevenlabs", f.name
        assert re.fullmatch(r"[A-Za-z0-9]{20}", profil.get_provider_voice_id("elevenlabs")), f.name


@pytest.mark.parametrize("stabilitas, terkirim", [(0.1, 0.0), (0.35, 0.5), (0.65, 0.5), (0.8, 1.0)])
def test_v3_stability_uses_its_three_presets(tmp_path, panggilan, stabilitas, terkirim):
    provider = ProviderFactory.create("elevenlabs", load_voice_config(ROOT))
    provider.generate(permintaan(tmp_path, model_id="eleven_v3", voice_settings={"stability": stabilitas}))
    assert panggilan[-1]["voice_settings"]["stability"] == terkirim


def test_changed_tags_make_the_cache_stale(tmp_path, panggilan, monkeypatch):
    dm = DialogueManager(registry=registry())
    naskah = dm.validate_script_dict({"scene_id": "s", "dialogues": [
        {"turn_id": "t", "character_id": "raka", "text": TEKS, "emotion": "sad", "delivery": "relaxed"}]})
    provider = ProviderFactory.create("elevenlabs", load_voice_config(ROOT))
    jalan = lambda: dm.process_script(script=naskah, provider=provider, output_dir=tmp_path)[0]
    jalan()
    assert jalan().cached
    monkeypatch.setitem(voice_director.EMOTION_TAGS, "sad", "[sighs]")
    assert not jalan().cached
    assert panggilan[-1]["text"] == f"[sighs] {TEKS}"
