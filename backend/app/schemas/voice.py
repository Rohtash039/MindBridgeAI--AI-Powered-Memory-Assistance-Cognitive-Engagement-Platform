"""Voice and North Eastern Region (NER) multilingual configuration schemas."""

from pydantic import BaseModel

from app.schemas.common import SupportedLanguageCode


class LanguageSupportInfo(BaseModel):
    code: str
    name: str
    native_name: str
    region: str
    status: str  # "implemented" | "partial_support" | "planned_integration"
    status_label: str = "Full UI Support"
    ui_supported: bool = True
    ai_supported: bool = True
    rag_supported: bool = True
    voice_stt_supported: bool
    voice_tts_supported: bool
    translation_provider_ready: bool = False
    speech_locale: str = "en-IN"
    provider_target: str


class VoiceStatusResponse(BaseModel):
    browser_speech_recommended: bool
    bhashini_configured: bool
    ai4bharat_configured: bool
    implemented_languages: list[LanguageSupportInfo]
    upcoming_ner_languages: list[LanguageSupportInfo]


class VoiceTranscribeFallbackRequest(BaseModel):
    transcript_text: str
    language: SupportedLanguageCode = "en"


class VoiceSynthesizePreviewRequest(BaseModel):
    text: str
    language: SupportedLanguageCode = "en"


class TranslateTextRequest(BaseModel):
    text: str
    source_lang: SupportedLanguageCode = "en"
    target_lang: SupportedLanguageCode = "en"
