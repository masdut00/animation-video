"""CLI: Validate generated WAV audio files with automated Audio Quality Control."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

AUDIO_ENGINE_ROOT = Path(__file__).resolve().parents[1]
if str(AUDIO_ENGINE_ROOT) not in sys.path:
    sys.path.insert(0, str(AUDIO_ENGINE_ROOT))

from voice_engine.audio_quality import AudioQualityChecker
from voice_engine.config_manager import find_project_root, load_voice_config


def main() -> int:
    parser = argparse.ArgumentParser(description="Validate WAV audio files for quality and integrity.")
    parser.add_argument("--input", required=True, help="Path to a .wav file or directory containing .wav files.")
    parser.add_argument("--json", action="store_true", help="Output validation report as JSON.")
    args = parser.parse_args()

    root = find_project_root()
    config = load_voice_config(root)
    checker = AudioQualityChecker(config.get("quality_control", {}))

    target = Path(args.input)
    if not target.is_absolute():
        target = root / target

    if not target.exists():
        print(f"Input path does not exist: {target}")
        return 1

    files = [target] if target.is_file() else sorted(target.rglob("*.wav"))
    if not files:
        print(f"No .wav files found in: {target}")
        return 0

    reports = [checker.validate(f) for f in files]
    if args.json:
        print(json.dumps([r.to_dict() for r in reports], indent=2))
    else:
        for r in reports:
            status = "PASS" if r.passed else "FAIL"
            print(
                f"[{status}] {r.file_path} | dur={r.duration_sec:.2f}s | "
                f"sr={r.sample_rate}Hz | peak={r.peak_level:.3f}"
            )
            for w in r.warnings:
                print(f"  Warning: {w}")
            for e in r.errors:
                print(f"  Error  : {e}")

    return 0 if all(r.passed for r in reports) else 1


if __name__ == "__main__":
    raise SystemExit(main())
