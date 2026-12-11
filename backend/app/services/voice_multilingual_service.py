"""Voice and NER multilingual provider interfaces (Bhashini / AI4Bharat ready)."""

from abc import ABC, abstractmethod
from typing import Any

import httpx

from app.core.config import Settings
from app.core.logging import get_logger
from app.schemas.voice import LanguageSupportInfo, VoiceStatusResponse

logger = get_logger(__name__)

# Official Bhashini ULCA / Dhruva inference endpoint (only invoked when keys are present)
BHASHINI_PIPELINE_URL = "https://dhruva-api.bhashini.gov.in/services/inference/pipeline"


class BaseTranslationSpeechProvider(ABC):
    """Abstract interface for NER speech/translation integrations (Bhashini / AI4Bharat)."""

    provider_name: str

    @abstractmethod
    def is_configured(self) -> bool:
        """Return whether external API credentials are present."""

    @abstractmethod
    async def translate(
        self, text: str, source_lang: str, target_lang: str
    ) -> dict[str, Any]:
        """Translate text between supported languages without fabricating output on failure."""


class BhashiniProvider(BaseTranslationSpeechProvider):
    provider_name = "bhashini"

    def __init__(self, api_key: str, user_id: str) -> None:
        self._api_key = api_key.strip()
        self._user_id = user_id.strip()

    def is_configured(self) -> bool:
        return bool(self._api_key and self._user_id)

    async def translate(
        self, text: str, source_lang: str, target_lang: str
    ) -> dict[str, Any]:
        if not self.is_configured():
            return {
                "supported": False,
                "translated": False,
                "fallback_used": True,
                "provider": self.provider_name,
                "status": "provider-not-configured",
                "text": text,
            }
        payload = {
            "pipelineTasks": [
                {
                    "taskType": "translation",
                    "config": {
                        "language": {
                            "sourceLanguage": source_lang,
                            "targetLanguage": target_lang,
                        }
                    },
                }
            ],
            "inputData": {"input": [{"source": text}]},
        }
        headers = {
            "userID": self._user_id,
            "ulcaApiKey": self._api_key,
            "Content-Type": "application/json",
        }
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.post(
                    BHASHINI_PIPELINE_URL, json=payload, headers=headers
                )
                resp.raise_for_status()
                data = resp.json()
            output_text = (
                data.get("pipelineResponse", [{}])[0]
                .get("output", [{}])[0]
                .get("target")
            )
            if isinstance(output_text, str) and output_text.strip():
                return {
                    "supported": True,
                    "translated": True,
                    "fallback_used": False,
                    "provider": self.provider_name,
                    "source_lang": source_lang,
                    "target_lang": target_lang,
                    "text": output_text.strip(),
                }
            return {
                "supported": True,
                "translated": False,
                "fallback_used": True,
                "provider": self.provider_name,
                "status": "empty_provider_response",
                "text": text,
            }
        except Exception as exc:
            logger.warning("Bhashini translation fallback triggered: %s", type(exc).__name__)
            return {
                "supported": True,
                "translated": False,
                "fallback_used": True,
                "provider": self.provider_name,
                "status": f"provider_error:{type(exc).__name__}",
                "text": text,
            }


class AI4BharatProvider(BaseTranslationSpeechProvider):
    provider_name = "ai4bharat"

    def __init__(self, api_key: str) -> None:
        self._api_key = api_key.strip()

    def is_configured(self) -> bool:
        return bool(self._api_key)

    async def translate(
        self, text: str, source_lang: str, target_lang: str
    ) -> dict[str, Any]:
        if not self.is_configured():
            return {
                "supported": False,
                "translated": False,
                "fallback_used": True,
                "provider": self.provider_name,
                "status": "provider-not-configured",
                "text": text,
            }
        # Configured endpoint placeholder (never claims translated=True without actual NMT response)
        return {
            "supported": True,
            "translated": False,
            "fallback_used": True,
            "provider": self.provider_name,
            "status": "endpoint-not-bound",
            "source_lang": source_lang,
            "target_lang": target_lang,
            "text": text,
        }


def _build_language_catalog(
    ai_configured: bool, external_voice_configured: bool
) -> tuple[list[LanguageSupportInfo], list[LanguageSupportInfo]]:
    implemented: list[LanguageSupportInfo] = [
        LanguageSupportInfo(
            code="en",
            name="English",
            native_name="English",
            region="Pan-India / NER",
            status="implemented",
            status_label="Full UI, AI, RAG & Browser Voice",
            ui_supported=True,
            ai_supported=ai_configured,
            rag_supported=True,
            voice_stt_supported=True,
            voice_tts_supported=True,
            translation_provider_ready=True,
            speech_locale="en-IN",
            provider_target="UI Translation Pack + Web Speech API + Gemini",
        ),
        LanguageSupportInfo(
            code="hi",
            name="Hindi",
            native_name="हिन्दी (Hindi)",
            region="Pan-India / NER",
            status="implemented",
            status_label="Full UI, AI, RAG & Browser Voice",
            ui_supported=True,
            ai_supported=ai_configured,
            rag_supported=True,
            voice_stt_supported=True,
            voice_tts_supported=True,
            translation_provider_ready=True,
            speech_locale="hi-IN",
            provider_target="UI Translation Pack + Web Speech API + Gemini",
        ),
        LanguageSupportInfo(
            code="bn",
            name="Bengali",
            native_name="বাংলা (Bengali)",
            region="Tripura / Barak Valley (NER)",
            status="implemented",
            status_label="Full UI, AI, RAG & Browser Voice (OS-dependent)",
            ui_supported=True,
            ai_supported=ai_configured,
            rag_supported=True,
            voice_stt_supported=True,
            voice_tts_supported=True,
            translation_provider_ready=external_voice_configured or ai_configured,
            speech_locale="bn-IN",
            provider_target="UI Translation Pack + Web Speech API (bn-IN) + Gemini",
        ),
    ]

    ner_regional_specs = [
        ("as", "Assamese", "অসমীয়া (Assamese)", "Assam (NER)", "Bhashini / AI4Bharat"),
        ("mni", "Meiteilon (Manipuri)", "ꯃꯩꯇꯩꯂꯣꯟ (Meiteilon)", "Manipur (NER)", "Bhashini / AI4Bharat"),
        ("brx", "Bodo", "बड़ो (Bodo)", "Bodoland / Assam (NER)", "Bhashini / AI4Bharat"),
        ("kha", "Khasi", "Ka Ktien Khasi", "Meghalaya (NER)", "AI4Bharat / Community Corpus"),
        ("grt", "Garo", "A·chik (Garo)", "Meghalaya (NER)", "AI4Bharat / Community Corpus"),
        ("lus", "Mizo", "Mizo ṭawng (Mizo)", "Mizoram (NER)", "Bhashini / AI4Bharat"),
    ]

    regional: list[LanguageSupportInfo] = []
    for code, name, native_name, region, provider_target in ner_regional_specs:
        regional.append(
            LanguageSupportInfo(
                code=code,
                name=name,
                native_name=native_name,
                region=region,
                status="partial_support" if not external_voice_configured else "implemented",
                status_label=(
                    "Full UI, AI & RAG Active • External Voice Configuration Required"
                    if not external_voice_configured
                    else "Full UI, AI, RAG & Bhashini Active"
                ),
                ui_supported=True,
                ai_supported=ai_configured,
                rag_supported=True,
                voice_stt_supported=external_voice_configured,
                voice_tts_supported=external_voice_configured,
                translation_provider_ready=external_voice_configured,
                speech_locale=f"{code}-IN",
                provider_target=provider_target,
            )
        )

    return implemented, regional


class VoiceMultilingualService:
    _translation_cache: dict[tuple[str, str, str], dict[str, Any]] = {}

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.bhashini = BhashiniProvider(
            settings.bhashini_api_key, settings.bhashini_user_id
        )
        self.ai4bharat = AI4BharatProvider(settings.ai4bharat_api_key)

    def get_status(self) -> VoiceStatusResponse:
        ext_configured = (
            self.bhashini.is_configured() or self.ai4bharat.is_configured()
        )
        ai_configured = self.settings.active_llm_status.get("configured", False)
        implemented, regional = _build_language_catalog(
            ai_configured=bool(ai_configured),
            external_voice_configured=ext_configured,
        )
        return VoiceStatusResponse(
            browser_speech_recommended=True,
            bhashini_configured=self.bhashini.is_configured(),
            ai4bharat_configured=self.ai4bharat.is_configured(),
            implemented_languages=implemented,
            upcoming_ner_languages=regional,
        )

    async def translate_text(
        self, text: str, source_lang: str, target_lang: str
    ) -> dict[str, Any]:
        if source_lang == target_lang or not text.strip():
            return {
                "supported": True,
                "translated": True,
                "fallback_used": False,
                "provider": "passthrough",
                "text": text,
            }

        cache_key = (source_lang, target_lang, text.strip())
        if cache_key in self._translation_cache:
            return dict(self._translation_cache[cache_key])

        if self.bhashini.is_configured():
            result = await self.bhashini.translate(text, source_lang, target_lang)
        elif self.ai4bharat.is_configured():
            result = await self.ai4bharat.translate(text, source_lang, target_lang)
        else:
            return {
                "supported": False,
                "translated": False,
                "fallback_used": True,
                "provider": "none",
                "status": "provider-not-configured",
                "source_lang": source_lang,
                "target_lang": target_lang,
                "text": text,
            }

        if result.get("translated") and len(self._translation_cache) < 512:
            self._translation_cache[cache_key] = dict(result)
        return result
