"""Audio exporter for WAV master and MP3 distribution formats."""

from __future__ import annotations

import shutil
import subprocess
from pathlib import Path


class AudioExportError(RuntimeError):
    """Raised when audio export fails."""


class AudioExporter:
    """Exports mixed audio into WAV master and MP3 formats via FFmpeg."""

    def __init__(self, sample_rate: int = 24000, mp3_bitrate: str = "192k") -> None:
        self.sample_rate = int(sample_rate)
        self.mp3_bitrate = mp3_bitrate

    def export_wav_master(self, source_wav: Path, target_wav: Path) -> Path:
        """Copy or re-encode WAV master to target_wav."""
        src = Path(source_wav)
        dst = Path(target_wav)
        if not src.exists():
            raise AudioExportError(f"Source WAV not found: {src}")
        dst.parent.mkdir(parents=True, exist_ok=True)
        if src.resolve() != dst.resolve():
            shutil.copy2(src, dst)
        return dst

    def export_mp3(self, source_wav: Path, target_mp3: Path) -> Path:
        """Encode WAV master to MP3 using FFmpeg without shell=True."""
        src = Path(source_wav)
        dst = Path(target_mp3)
        if not src.exists():
            raise AudioExportError(f"Source WAV not found: {src}")

        ffmpeg_bin = shutil.which("ffmpeg")
        if not ffmpeg_bin:
            raise AudioExportError(
                "FFmpeg is not installed or not in PATH, cannot export MP3. "
                "Install on Windows PowerShell via: winget install Gyan.FFmpeg"
            )

        dst.parent.mkdir(parents=True, exist_ok=True)
        cmd = [
            ffmpeg_bin,
            "-y",
            "-i",
            str(src),
            "-ar",
            str(self.sample_rate),
            "-b:a",
            self.mp3_bitrate,
            str(dst),
        ]
        proc = subprocess.run(cmd, capture_output=True, text=True, check=False)
        if proc.returncode != 0:
            raise AudioExportError(f"FFmpeg MP3 export failed: {proc.stderr.strip()}")
        return dst
