"""Automated Audio Quality Control (QC) for generated voice WAV files."""

from __future__ import annotations

import shutil
import struct
import subprocess
import wave
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any


@dataclass
class AudioQualityReport:
    """Detailed validation report for a single audio file."""

    file_path: Path
    passed: bool
    exists: bool = False
    non_empty: bool = False
    decodable: bool = False
    format_valid: bool = False
    duration_sec: float = 0.0
    sample_rate: int = 0
    channels: int = 0
    sample_width_bytes: int = 0
    peak_level: float = 0.0
    clipping_detected: bool = False
    leading_silence_sec: float = 0.0
    trailing_silence_sec: float = 0.0
    max_internal_silence_sec: float = 0.0
    warnings: list[str] = field(default_factory=list)
    errors: list[str] = field(default_factory=list)

    def to_dict(self) -> dict[str, Any]:
        return {
            "file_path": str(self.file_path),
            "passed": self.passed,
            "exists": self.exists,
            "non_empty": self.non_empty,
            "decodable": self.decodable,
            "format_valid": self.format_valid,
            "duration_sec": round(self.duration_sec, 4),
            "sample_rate": self.sample_rate,
            "channels": self.channels,
            "sample_width_bytes": self.sample_width_bytes,
            "peak_level": round(self.peak_level, 4),
            "clipping_detected": self.clipping_detected,
            "leading_silence_sec": round(self.leading_silence_sec, 4),
            "trailing_silence_sec": round(self.trailing_silence_sec, 4),
            "max_internal_silence_sec": round(self.max_internal_silence_sec, 4),
            "warnings": list(self.warnings),
            "errors": list(self.errors),
        }


class AudioQualityChecker:
    """Validates WAV integrity, duration, sample rate, clipping, and silence."""

    def __init__(self, qc_config: dict[str, Any] | None = None) -> None:
        cfg = qc_config or {}
        self.min_duration_sec = float(cfg.get("min_duration_sec", 0.15))
        self.max_duration_sec = float(cfg.get("max_duration_sec", 120.0))
        self.expected_sample_rate = int(cfg.get("expected_sample_rate", 24000))
        self.clipping_threshold = float(cfg.get("clipping_threshold", 0.99))
        self.max_unexpected_silence_sec = float(cfg.get("max_unexpected_silence_sec", 3.0))
        self.silence_amplitude_threshold = float(cfg.get("silence_amplitude_threshold", 0.005))

    def validate(self, file_path: Path, allow_intentional_pauses: bool = True) -> AudioQualityReport:
        """Run full quality checks on an audio file."""
        path = Path(file_path)
        report = AudioQualityReport(file_path=path, passed=False)

        if not path.exists():
            report.errors.append(f"Audio file does not exist: {path}")
            return report
        report.exists = True

        if path.stat().st_size == 0:
            report.errors.append("Audio file is empty (0 bytes).")
            return report
        report.non_empty = True

        if path.suffix.lower() != ".wav":
            report.errors.append(f"Expected .wav output format, got '{path.suffix}'.")
            return report
        report.format_valid = True

        try:
            with wave.open(str(path), "rb") as wf:
                channels = wf.getnchannels()
                sample_width = wf.getsampwidth()
                sample_rate = wf.getframerate()
                n_frames = wf.getnframes()
                raw_frames = wf.readframes(n_frames)
        except (wave.Error, EOFError, OSError) as exc:
            report.errors.append(f"WAV decoding failed: {exc}")
            return report

        report.decodable = True
        report.channels = channels
        report.sample_rate = sample_rate
        report.sample_width_bytes = sample_width

        if sample_rate <= 0 or n_frames <= 0:
            report.errors.append("WAV file has zero frames or invalid sample rate.")
            return report

        duration = n_frames / float(sample_rate)
        report.duration_sec = duration

        if duration < self.min_duration_sec:
            report.errors.append(f"Audio duration {duration:.3f}s is below minimum {self.min_duration_sec}s.")
        if duration > self.max_duration_sec:
            report.warnings.append(f"Audio duration {duration:.3f}s exceeds {self.max_duration_sec}s.")

        if sample_rate != self.expected_sample_rate:
            report.warnings.append(
                f"Sample rate {sample_rate}Hz differs from configured {self.expected_sample_rate}Hz."
            )

        if sample_width == 2:
            samples = self._unpack_int16(raw_frames)
            max_possible = 32768.0
        elif sample_width == 1:
            samples = [b - 128 for b in raw_frames]
            max_possible = 128.0
        else:
            report.warnings.append(f"Unsupported sample width {sample_width} bytes for peak/silence scan.")
            samples = []
            max_possible = 1.0

        if samples:
            norm_samples = [abs(s) / max_possible for s in samples]
            peak = max(norm_samples)
            report.peak_level = peak
            if peak >= self.clipping_threshold:
                report.clipping_detected = True
                report.warnings.append(f"Peak level {peak:.3f} indicates potential clipping.")
            if peak < 0.01:
                report.errors.append(f"Audio appears nearly silent (peak={peak:.4f}).")

            lead, trail, max_internal = self._measure_silence(
                norm_samples, sample_rate * channels, self.silence_amplitude_threshold
            )
            report.leading_silence_sec = lead
            report.trailing_silence_sec = trail
            report.max_internal_silence_sec = max_internal

            if max_internal > self.max_unexpected_silence_sec:
                msg = (
                    f"Long internal silence detected ({max_internal:.2f}s > "
                    f"{self.max_unexpected_silence_sec:.2f}s)."
                )
                if allow_intentional_pauses:
                    report.warnings.append(msg + " (Not rejected; intentional pauses allowed.)")
                else:
                    report.errors.append(msg)

        # Optional ffprobe integrity verification if available
        ffprobe_bin = shutil.which("ffprobe")
        if ffprobe_bin:
            proc = subprocess.run(
                [ffprobe_bin, "-v", "error", "-show_format", "-of", "json", str(path)],
                capture_output=True,
                text=True,
                check=False,
            )
            if proc.returncode != 0:
                report.errors.append(f"ffprobe integrity check failed: {proc.stderr.strip()}")

        report.passed = len(report.errors) == 0
        return report

    @staticmethod
    def _unpack_int16(raw_frames: bytes) -> list[int]:
        count = len(raw_frames) // 2
        if count == 0:
            return []
        return list(struct.unpack(f"<{count}h", raw_frames[: count * 2]))

    @staticmethod
    def _measure_silence(
        norm_samples: list[float],
        samples_per_sec: int,
        threshold: float,
    ) -> tuple[float, float, float]:
        if not norm_samples or samples_per_sec <= 0:
            return 0.0, 0.0, 0.0

        first_non_silent = next((i for i, v in enumerate(norm_samples) if v >= threshold), len(norm_samples))
        last_non_silent = next(
            (i for i in range(len(norm_samples) - 1, -1, -1) if norm_samples[i] >= threshold),
            0,
        )
        lead = first_non_silent / float(samples_per_sec)
        trail = max(0, len(norm_samples) - 1 - last_non_silent) / float(samples_per_sec)

        max_run = 0
        current_run = 0
        for v in norm_samples[first_non_silent : last_non_silent + 1]:
            if v < threshold:
                current_run += 1
                if current_run > max_run:
                    max_run = current_run
            else:
                current_run = 0
        max_internal = max_run / float(samples_per_sec)
        return lead, trail, max_internal
