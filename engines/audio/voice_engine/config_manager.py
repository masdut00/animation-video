"""Configuration loader and Free Tier usage/quota safeguard manager."""

from __future__ import annotations

import json
import os
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import yaml
from dotenv import load_dotenv

from .base_provider import FreeTierViolationError


def find_project_root(start_path: Path | None = None) -> Path:
    """Locate the AI-ANIMATION-STUDIO project root directory."""
    current = (start_path or Path(__file__)).resolve()
    for candidate in [current, *current.parents]:
        if (candidate / "config" / "voice_config.yaml").exists():
            return candidate
    return Path.cwd()


def load_voice_config(project_root: Path | None = None) -> dict[str, Any]:
    """Load .env (if present) and config/voice_config.yaml."""
    root = project_root or find_project_root()
    env_file = root / ".env"
    if env_file.exists():
        load_dotenv(dotenv_path=env_file, override=False)

    config_path = root / "config" / "voice_config.yaml"
    if not config_path.exists():
        raise FileNotFoundError(f"Missing configuration file: {config_path}")

    data = yaml.safe_load(config_path.read_text(encoding="utf-8")) or {}

    # Environment overrides for safe runtime control
    if os.getenv("DEFAULT_TTS_PROVIDER"):
        data["default_provider"] = os.getenv("DEFAULT_TTS_PROVIDER", data.get("default_provider", "elevenlabs")).strip().lower()

    env_free_tier = os.getenv("FREE_TIER_ONLY")
    if env_free_tier is not None:
        data["free_tier_only"] = env_free_tier.strip().lower() in {"1", "true", "yes", "on"}

    data["_project_root"] = str(root)
    return data


class UsageGuard:
    """Enforces session request limits and records provider/model usage."""

    def __init__(self, state_path: Path, max_requests_per_session: int = 10, free_tier_only: bool = True) -> None:
        self.state_path = Path(state_path)
        self.max_requests_per_session = int(max_requests_per_session)
        self.free_tier_only = bool(free_tier_only)
        self.session_requests = 0
        self._state = self._load_state()

    def _load_state(self) -> dict[str, Any]:
        if self.state_path.exists():
            try:
                return json.loads(self.state_path.read_text(encoding="utf-8"))
            except (OSError, json.JSONDecodeError):
                pass
        return {
            "free_tier_only": self.free_tier_only,
            "max_requests_per_session": self.max_requests_per_session,
            "session_requests_made": 0,
            "total_requests_made": 0,
            "last_provider": None,
            "last_model": None,
            "last_error": None,
            "quota_notes": (
                "Provider quotas (RPM/TPM/RPD) are enforced server-side. "
                "Remaining quota is unknown locally unless returned by provider errors or headers."
            ),
            "history": [],
        }

    def _save_state(self) -> None:
        self.state_path.parent.mkdir(parents=True, exist_ok=True)
        self.state_path.write_text(json.dumps(self._state, indent=2, ensure_ascii=False), encoding="utf-8")

    def check_can_request(self, planned_requests: int = 1) -> None:
        """Raise FreeTierViolationError if planned requests exceed session limit."""
        if planned_requests < 0:
            raise ValueError("planned_requests must be non-negative")
        if self.session_requests + planned_requests > self.max_requests_per_session:
            raise FreeTierViolationError(
                f"Session request limit exceeded: {self.session_requests} used + {planned_requests} planned "
                f"> max_requests_per_session ({self.max_requests_per_session})."
            )

    def record_request(self, provider: str, model: str, turn_id: str, success: bool, error: str | None = None) -> None:
        """Record a completed API request attempt (never logs secrets)."""
        self.session_requests += 1
        self._state["free_tier_only"] = self.free_tier_only
        self._state["max_requests_per_session"] = self.max_requests_per_session
        self._state["session_requests_made"] = self.session_requests
        self._state["total_requests_made"] = int(self._state.get("total_requests_made", 0)) + 1
        self._state["last_provider"] = provider
        self._state["last_model"] = model
        self._state["last_error"] = error
        history = list(self._state.get("history", []))
        history.append(
            {
                "timestamp_utc": datetime.now(timezone.utc).isoformat(),
                "provider": provider,
                "model": model,
                "turn_id": turn_id,
                "success": success,
                "error": error,
            }
        )
        # Keep history bounded
        self._state["history"] = history[-100:]
        self._save_state()
