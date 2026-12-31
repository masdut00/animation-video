"""Local audio mixer: concatenates dialogue turns, inserts pauses, normalizes, and mixes BGM/SFX."""

from __future__ import annotations

import shutil
import struct
import subprocess
import wave
from dataclasses import dataclass
from pathlib import Path
from typing import Any


@dataclass
class MixTrackItem:
    """Single dialogue audio segment in playback order."""

    audio_path: Path
    pause_before_ms: int = 0
    pause_after_ms: int = 350
    volume: float = 1.0


@dataclass
class SoundEffectCue:
    """Sound effect overlay cue at a specific offset."""

    audio_path: Path
    start_ms: int = 0
    volume: float = 0.8


class AudioMixerError(RuntimeError):
    """Raised when local audio mixing fails."""


class AudioMixer:
    """Concatenates dialogue turns and mixes optional BGM and SFX locally."""

    def __init__(self, sample_rate: int = 24000, channels: int = 1) -> None:
        self.sample_rate = int(sample_rate)
        self.channels = int(channels)

    @staticmethod
    def has_ffmpeg() -> bool:
        return shutil.which("ffmpeg") is not None

    def mix_dialogue_sequence(
        self,
        items: list[MixTrackItem],
        output_wav_path: Path,
        bgm_path: Path | None = None,
        bgm_volume: float = 0.22,
        sfx_cues: list[SoundEffectCue] | None = None,
        normalize: bool = True,
    ) -> Path:
        """Assemble dialogue turns with pauses, optional normalization, BGM, and SFX.

        Preserves all original generated audio files untouched.
        """
        if not items:
            raise AudioMixerError("No dialogue audio items provided to mix.")

        for item in items:
            if not item.audio_path.exists():
                raise AudioMixerError(f"Missing dialogue audio file: {item.audio_path}")

        output_wav_path = Path(output_wav_path)
        output_wav_path.parent.mkdir(parents=True, exist_ok=True)

        # Step 1: Assemble ordered dialogue sequence with pauses (pure-Python WAV safe & deterministic)
        dialogue_only_path = output_wav_path.with_name(output_wav_path.stem + "_dialogue_tmp.wav")
        self._concat_wavs_pure_python(items, dialogue_only_path, normalize=normalize)

        has_extras = bgm_path is not None or bool(sfx_cues)
        if not has_extras:
            dialogue_only_path.replace(output_wav_path)
            return output_wav_path

        # Step 2: Mix BGM and SFX using FFmpeg (no shell=True)
        ffmpeg_bin = shutil.which("ffmpeg")
        if not ffmpeg_bin:
            dialogue_only_path.unlink(missing_ok=True)
            raise AudioMixerError(
                "FFmpeg is required to mix background music or sound effects. "
                "Install on Windows via: winget install Gyan.FFmpeg"
            )

        try:
            self._mix_with_ffmpeg(
                ffmpeg_bin=ffmpeg_bin,
                dialogue_wav=dialogue_only_path,
                output_wav=output_wav_path,
                bgm_path=bgm_path,
                bgm_volume=bgm_volume,
                sfx_cues=sfx_cues or [],
            )
        finally:
            dialogue_only_path.unlink(missing_ok=True)

        return output_wav_path

    def _concat_wavs_pure_python(
        self,
        items: list[MixTrackItem],
        output_path: Path,
        normalize: bool = True,
    ) -> None:
        """Concatenate 16-bit PCM WAV files with silence padding and peak normalization."""
        combined_samples: list[int] = []
        target_rate = self.sample_rate
        target_channels = self.channels

        for idx, item in enumerate(items):
            with wave.open(str(item.audio_path), "rb") as wf:
                rate = wf.getframerate()
                channels = wf.getnchannels()
                width = wf.getsampwidth()
                if width != 2:
                    raise AudioMixerError(
                        f"Unsupported WAV sample width ({width} bytes) in {item.audio_path}. Expected 16-bit PCM."
                    )
                if idx == 0:
                    target_rate = rate
                    target_channels = channels
                elif rate != target_rate or channels != target_channels:
                    raise AudioMixerError(
                        f"Mismatched WAV format in {item.audio_path}: "
                        f"({rate}Hz, {channels}ch) vs ({target_rate}Hz, {target_channels}ch)."
                    )
                raw = wf.readframes(wf.getnframes())

            if item.pause_before_ms > 0:
                silence_frames = int(target_rate * (item.pause_before_ms / 1000.0)) * target_channels
                combined_samples.extend([0] * silence_frames)

            count = len(raw) // 2
            samples = struct.unpack(f"<{count}h", raw[: count * 2])
            if abs(item.volume - 1.0) > 1e-4:
                samples = tuple(max(-32768, min(32767, int(s * item.volume))) for s in samples)
            combined_samples.extend(samples)

            if item.pause_after_ms > 0:
                silence_frames = int(target_rate * (item.pause_after_ms / 1000.0)) * target_channels
                combined_samples.extend([0] * silence_frames)

        if normalize and combined_samples:
            peak = max(abs(s) for s in combined_samples)
            if peak > 0:
                target_peak = int(32767 * 0.89)  # ~ -1 dBFS headroom
                scale = target_peak / float(peak)
                combined_samples = [
                    max(-32768, min(32767, int(s * scale))) for s in combined_samples
                ]

        packed = struct.pack(f"<{len(combined_samples)}h", *combined_samples)
        with wave.open(str(output_path), "wb") as out_wf:
            out_wf.setnchannels(target_channels)
            out_wf.setsampwidth(2)
            out_wf.setframerate(target_rate)
            out_wf.writeframes(packed)

    def _mix_with_ffmpeg(
        self,
        ffmpeg_bin: str,
        dialogue_wav: Path,
        output_wav: Path,
        bgm_path: Path | None,
        bgm_volume: float,
        sfx_cues: list[SoundEffectCue],
    ) -> None:
        cmd: list[str] = [ffmpeg_bin, "-y", "-i", str(dialogue_wav)]
        filter_parts: list[str] = ["[0:a]loudnorm=I=-16:TP=-1.5:LRA=11[dlg]"]
        mix_inputs = ["[dlg]"]
        input_idx = 1

        if bgm_path is not None:
            if not bgm_path.exists():
                raise AudioMixerError(f"Missing BGM file: {bgm_path}")
            cmd.extend(["-stream_loop", "-1", "-i", str(bgm_path)])
            filter_parts.append(f"[{input_idx}:a]volume={bgm_volume:.3f}[bgm]")
            mix_inputs.append("[bgm]")
            input_idx += 1

        for cue in sfx_cues:
            if not cue.audio_path.exists():
                raise AudioMixerError(f"Missing SFX file: {cue.audio_path}")
            cmd.extend(["-i", str(cue.audio_path)])
            delay = max(0, int(cue.start_ms))
            filter_parts.append(
                f"[{input_idx}:a]adelay={delay}|{delay},volume={cue.volume:.3f}[sfx{input_idx}]"
            )
            mix_inputs.append(f"[sfx{input_idx}]")
            input_idx += 1

        amix = f"{''.join(mix_inputs)}amix=inputs={len(mix_inputs)}:duration=first:dropout_transition=2[out]"
        filter_parts.append(amix)

        cmd.extend(
            [
                "-filter_complex",
                ";".join(filter_parts),
                "-map",
                "[out]",
                "-ar",
                str(self.sample_rate),
                "-ac",
                str(self.channels),
                str(output_wav),
            ]
        )

        proc = subprocess.run(cmd, capture_output=True, text=True, check=False)
        if proc.returncode != 0:
            raise AudioMixerError(f"FFmpeg mixing failed: {proc.stderr.strip()}")
