"""AI Animation Studio — Advanced Voice Acting System."""

from .base_provider import (
    AuthenticationError,
    BaseVoiceProvider,
    FreeTierViolationError,
    ModelUnavailableError,
    ProviderError,
    ProviderInspection,
    QuotaExhaustedError,
    VoiceGenerationRequest,
    VoiceGenerationResult,
    redact_secret,
    sanitize_text_for_logs,
)
from .character_registry import CharacterProfile, CharacterRegistry
from .config_manager import UsageGuard, find_project_root, load_voice_config
from .dialogue_manager import DialogueManager, DialogueScript, DialogueTurn
from .emotion_controller import EmotionController
from .pronunciation_manager import PronunciationManager
from .provider_factory import ProviderFactory
from .voice_consistency import VoiceConsistencyManager
from .voice_director import VoiceDirector

__all__ = [
    "AuthenticationError",
    "BaseVoiceProvider",
    "CharacterProfile",
    "CharacterRegistry",
    "DialogueManager",
    "DialogueScript",
    "DialogueTurn",
    "EmotionController",
    "FreeTierViolationError",
    "ModelUnavailableError",
    "PronunciationManager",
    "ProviderError",
    "ProviderFactory",
    "ProviderInspection",
    "QuotaExhaustedError",
    "UsageGuard",
    "VoiceConsistencyManager",
    "VoiceDirector",
    "VoiceGenerationRequest",
    "VoiceGenerationResult",
    "find_project_root",
    "load_voice_config",
    "redact_secret",
    "sanitize_text_for_logs",
]
