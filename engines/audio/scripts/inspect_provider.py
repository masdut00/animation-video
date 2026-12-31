"""CLI: Inspect TTS provider configuration, Free Tier safeguards, and optional remote model listing."""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

AUDIO_ENGINE_ROOT = Path(__file__).resolve().parents[1]
if str(AUDIO_ENGINE_ROOT) not in sys.path:
    sys.path.insert(0, str(AUDIO_ENGINE_ROOT))

from voice_engine.config_manager import find_project_root, load_voice_config
from voice_engine.provider_factory import ProviderFactory


def main() -> int:
    parser = argparse.ArgumentParser(description="Inspect TTS provider configuration and safety status.")
    parser.add_argument("--provider", default=None, help="Provider to inspect (cartesia, gemini, elevenlabs, or all).")
    parser.add_argument(
        "--verify-remote",
        action="store_true",
        help="Query provider model list API (read-only metadata, no audio generation).",
    )
    args = parser.parse_args()

    root = find_project_root()
    config = load_voice_config(root)

    targets = (
        ["cartesia", "gemini", "elevenlabs"]
        if args.provider == "all"
        else [args.provider or config.get("default_provider", "gemini")]
    )

    for prov_name in targets:
        provider = ProviderFactory.create(prov_name, config)
        info = provider.inspect(verify_remote=args.verify_remote)
        print(f"=== Provider: {info.provider.upper()} ===")
        print(f"  Configured         : {info.configured}")
        print(f"  API Key            : {info.api_key_masked}")
        print(f"  SDK Installed      : {info.sdk_installed}")
        print(f"  Selected Model     : {info.selected_model}")
        print(f"  FREE_TIER_ONLY     : {info.free_tier_only}")
        print(f"  Free-Tier Eligible : {info.free_tier_eligible}")
        print(f"  Model Verified     : {info.model_verified}")
        print(f"  Quota Status       : {info.quota_status}")
        if info.available_models_sample:
            print(f"  Account Models     : {', '.join(info.available_models_sample)}")
        if info.warnings:
            print("  Warnings:")
            for w in info.warnings:
                print(f"    - {w}")
        print()

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
