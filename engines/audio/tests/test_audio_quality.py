"""Tests for AudioQualityChecker and AudioMixer."""

import math
import struct
import wave
from pathlib import Path

from voice_engine.audio_mixer import AudioMixer, MixTrackItem
from voice_engine.audio_quality import AudioQualityChecker


def _write_test_wav(path: Path, duration_sec: float = 0.5, sample_rate: int = 24000, amp: float = 0.5) -> None:
    n_frames = int(duration_sec * sample_rate)
    samples = [int(amp * 32767 * math.sin(2 * math.pi * 440.0 * i / sample_rate)) for i in range(n_frames)]
    raw = struct.pack(f"<{len(samples)}h", *samples)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        wf.writeframes(raw)


def test_audio_quality_rejects_missing_empty_and_corrupt_files(tmp_path: Path):
    qc = AudioQualityChecker({"expected_sample_rate": 24000})

    missing = qc.validate(tmp_path / "missing.wav")
    assert missing.passed is False

    empty = tmp_path / "empty.wav"
    empty.write_bytes(b"")
    assert qc.validate(empty).passed is False

    corrupt = tmp_path / "corrupt.wav"
    corrupt.write_bytes(b"NOT_A_WAV_FILE")
    assert qc.validate(corrupt).passed is False


def test_audio_quality_passes_valid_wav(tmp_path: Path):
    wav_path = tmp_path / "valid.wav"
    _write_test_wav(wav_path, duration_sec=0.6, sample_rate=24000, amp=0.5)

    qc = AudioQualityChecker({"expected_sample_rate": 24000})
    report = qc.validate(wav_path)
    assert report.passed is True
    assert report.decodable is True
    assert report.sample_rate == 24000
    assert 0.55 <= report.duration_sec <= 0.65


def test_audio_mixer_concatenates_multiple_dialogue_files(tmp_path: Path):
    t1 = tmp_path / "turn_001.wav"
    t2 = tmp_path / "turn_002.wav"
    _write_test_wav(t1, duration_sec=0.4, sample_rate=24000, amp=0.4)
    _write_test_wav(t2, duration_sec=0.4, sample_rate=24000, amp=0.4)

    mixer = AudioMixer(sample_rate=24000, channels=1)
    master = tmp_path / "master.wav"
    out = mixer.mix_dialogue_sequence(
        items=[
            MixTrackItem(audio_path=t1, pause_before_ms=0, pause_after_ms=200),
            MixTrackItem(audio_path=t2, pause_before_ms=100, pause_after_ms=200),
        ],
        output_wav_path=master,
    )

    assert out.exists()
    # Original files remain untouched
    assert t1.exists() and t2.exists()

    qc = AudioQualityChecker({"expected_sample_rate": 24000})
    report = qc.validate(out)
    assert report.passed is True
    # 0.4 + 0.2 + 0.1 + 0.4 + 0.2 = 1.3s
    assert 1.25 <= report.duration_sec <= 1.35
