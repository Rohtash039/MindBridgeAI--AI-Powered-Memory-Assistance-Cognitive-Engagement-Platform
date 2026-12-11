"""Voice assistant and NER multilingual capability routes."""

from fastapi import APIRouter, Depends

from app.core.config import Settings, get_settings
from app.schemas.voice import (
    TranslateTextRequest,
    VoiceStatusResponse,
    VoiceSynthesizePreviewRequest,
    VoiceTranscribeFallbackRequest,
)
from app.security.dependencies import AuthenticatedUser, get_current_user
from app.services.voice_multilingual_service import VoiceMultilingualService

router = APIRouter(prefix="/voice", tags=["Voice & Multilingual"])

SPEECH_LOCALE_MAP = {
    "en": "en-IN",
    "hi": "hi-IN",
    "bn": "bn-IN",
}


@router.get("/status", response_model=VoiceStatusResponse)
async def get_voice_status(settings: Settings = Depends(get_settings)):
    return VoiceMultilingualService(settings).get_status()


@router.post("/transcribe-fallback")
async def transcribe_text_fallback(
    payload: VoiceTranscribeFallbackRequest,
    user: AuthenticatedUser = Depends(get_current_user),
):
    return {
        "accepted": True,
        "mode": "text_fallback",
        "language": payload.language,
        "transcript": payload.transcript_text.strip(),
        "actor_role": user.role,
    }


@router.post("/synthesize-preview")
async def synthesize_preview(
    payload: VoiceSynthesizePreviewRequest,
    settings: Settings = Depends(get_settings),
    user: AuthenticatedUser = Depends(get_current_user),
):
    svc = VoiceMultilingualService(settings)
    browser_supported = payload.language in SPEECH_LOCALE_MAP
    ext_configured = svc.bhashini.is_configured() or svc.ai4bharat.is_configured()
    return {
        "language": payload.language,
        "browser_tts_supported": browser_supported,
        "speech_lang_tag": SPEECH_LOCALE_MAP.get(payload.language, ""),
        "text": payload.text,
        "actor_role": user.role,
        "external_provider_status": (
            "configured"
            if ext_configured
            else "browser-speech-only"
            if browser_supported
            else "configuration-required"
        ),
    }


@router.post("/translate")
async def translate_text(
    payload: TranslateTextRequest,
    settings: Settings = Depends(get_settings),
    user: AuthenticatedUser = Depends(get_current_user),
):
    svc = VoiceMultilingualService(settings)
    result = await svc.translate_text(
        text=payload.text,
        source_lang=payload.source_lang,
        target_lang=payload.target_lang,
    )
    return {**result, "requested_by_role": user.role}
