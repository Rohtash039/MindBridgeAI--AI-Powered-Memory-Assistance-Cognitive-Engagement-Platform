"""LLM provider abstraction supporting Google Gemini 2.5 Flash, OpenAI, and explicit dev mock mode."""

from __future__ import annotations

import asyncio
import json
import re
from dataclasses import dataclass
from typing import Any, Literal

from langchain_core.messages import HumanMessage, SystemMessage
from pydantic import BaseModel, Field

from app.core.config import Settings
from app.core.logging import get_logger

logger = get_logger(__name__)


class SupervisorDecision(BaseModel):
    """Structured output schema for the Supervisor Agent."""

    intent: Literal[
        "memory_recall",
        "general_conversation",
        "game_recommendation",
        "activity_analysis",
        "reminder_inquiry",
        "clarification_needed",
    ] = Field(description="Classified user request intent.")
    selected_agent: Literal[
        "memory_rag_agent",
        "conversation_agent",
        "game_agent",
        "activity_agent",
        "reminder_agent",
    ] = Field(description="Target specialized LangGraph agent node.")
    confidence: float = Field(ge=0.0, le=1.0, default=0.85)
    reason: str = Field(description="Brief non-sensitive routing summary.")


@dataclass
class LLMGenerationResult:
    text: str
    provider: str
    model: str
    is_mock: bool
    provider_status: str
    error: str | None = None


class BaseLLMProvider:
    provider_name: str
    model_name: str
    is_mock: bool
    provider_status: str

    async def classify_intent(
        self,
        message: str,
        user_role: str,
        language: str,
        recent_context: str,
    ) -> SupervisorDecision:
        raise NotImplementedError

    async def generate_text(
        self,
        system_prompt: str,
        user_prompt: str,
        context_payload: dict[str, Any] | None = None,
    ) -> LLMGenerationResult:
        raise NotImplementedError


def _extract_text_content(content: Any) -> str:
    """Normalize LangChain AIMessage content (str or structured block list) to plain text."""
    if isinstance(content, str):
        return content.strip()
    if isinstance(content, list):
        parts: list[str] = []
        for block in content:
            if isinstance(block, str):
                parts.append(block)
            elif isinstance(block, dict) and block.get("type") == "text":
                parts.append(str(block.get("text", "")))
        return "\n".join(p.strip() for p in parts if p.strip()).strip()
    return str(content).strip()


class LangChainChatProvider(BaseLLMProvider):
    """Production LLM provider wrapping Google Gemini or OpenAI via LangChain."""

    def __init__(
        self,
        provider_name: str,
        model_name: str,
        chat_model: Any,
        timeout_seconds: int = 25,
    ) -> None:
        self.provider_name = provider_name
        self.model_name = model_name
        self._model = chat_model
        self._timeout_seconds = timeout_seconds
        self.is_mock = False
        self.provider_status = "configured"

    async def classify_intent(
        self,
        message: str,
        user_role: str,
        language: str,
        recent_context: str,
    ) -> SupervisorDecision:
        system = (
            "You are the Supervisor Agent for MindBridge AI, a non-clinical memory "
            "assistance and cognitive engagement platform.\n"
            "The user may write in English, Hindi, Assamese, Bengali, Meiteilon (Manipuri), "
            "Bodo, Khasi, Garo, or Mizo.\n"
            "Route the request to exactly one specialized agent:\n"
            "- memory_rag_agent: personal life memories, family, past hobbies, hometown, events.\n"
            "- game_agent: asking what game to play, cognitive games, puzzles, difficulty.\n"
            "- activity_agent: asking for activity summaries, weekly participation, game stats.\n"
            "- reminder_agent: asking about upcoming reminders, schedules, or reminder details.\n"
            "- conversation_agent: greetings, loneliness, general supportive chat, unclear.\n"
            "Respond strictly matching the SupervisorDecision schema."
        )
        human = (
            f"User role: {user_role}\n"
            f"Language: {language}\n"
            f"Recent context: {recent_context}\n"
            f"User message: {message}"
        )
        try:
            structured = self._model.with_structured_output(SupervisorDecision)
            decision = await asyncio.wait_for(
                structured.ainvoke(
                    [SystemMessage(content=system), HumanMessage(content=human)]
                ),
                timeout=self._timeout_seconds,
            )
            if isinstance(decision, SupervisorDecision):
                return decision
        except Exception as exc:
            logger.warning(
                "Structured supervisor routing fallback due to LLM error: %s",
                type(exc).__name__,
            )
        return _heuristic_supervisor_decision(message, user_role)

    async def generate_text(
        self,
        system_prompt: str,
        user_prompt: str,
        context_payload: dict[str, Any] | None = None,
    ) -> LLMGenerationResult:
        full_user = user_prompt
        if context_payload:
            full_user = (
                f"{user_prompt}\n\nVerified Context JSON:\n"
                f"{json.dumps(context_payload, default=str, ensure_ascii=False)}"
            )
        try:
            response = await asyncio.wait_for(
                self._model.ainvoke(
                    [
                        SystemMessage(content=system_prompt),
                        HumanMessage(content=full_user),
                    ]
                ),
                timeout=self._timeout_seconds,
            )
            content = _extract_text_content(response.content)
            return LLMGenerationResult(
                text=content,
                provider=self.provider_name,
                model=self.model_name,
                is_mock=False,
                provider_status="configured",
            )
        except Exception as exc:
            logger.exception("LLM generation failed")
            return LLMGenerationResult(
                text="",
                provider=self.provider_name,
                model=self.model_name,
                is_mock=False,
                provider_status="provider_error",
                error=f"{type(exc).__name__}: {exc}",
            )


class LocalMockLLMProvider(BaseLLMProvider):
    """Explicitly labeled local mock provider used ONLY when LLM credentials are absent.

    Never fabricates personal memories; strictly formats responses from verified
    tool and RAG results passed in context_payload.
    """

    provider_name = "mock_dev_fallback"
    model_name = "local-mock-dev"
    is_mock = True
    provider_status = "provider-not-configured"

    async def classify_intent(
        self,
        message: str,
        user_role: str,
        language: str,
        recent_context: str,
    ) -> SupervisorDecision:
        return _heuristic_supervisor_decision(message, user_role)

    async def generate_text(
        self,
        system_prompt: str,
        user_prompt: str,
        context_payload: dict[str, Any] | None = None,
    ) -> LLMGenerationResult:
        payload = context_payload or {}
        mode = payload.get("agent_type", "conversation_agent")

        if mode == "memory_rag_agent":
            memories = payload.get("retrieved_memories", [])
            if not memories:
                return self._wrap(
                    "I don't have verified information about that right now. Perhaps your caregiver can help add and approve that memory."
                )
            top = memories[0]
            people = (
                f" Related people: {', '.join(top['related_people'])}."
                if top.get("related_people")
                else ""
            )
            when = f" ({top['event_date']})" if top.get("event_date") else ""
            return self._wrap(
                f"Based on your caregiver-approved memory \"{top['title']}\"{when}: "
                f"{top['description']}{people}"
            )

        if mode == "game_agent":
            rec = payload.get("recommendation") or {}
            game_name = rec.get("title", "Memory Match")
            diff = rec.get("suggested_difficulty", "easy")
            reason = rec.get("reason", "It is a calm, enjoyable activity.")
            return self._wrap(
                f"I recommend trying {game_name} on the {diff} level today. {reason}"
            )

        if mode == "activity_agent":
            summary = payload.get("activity_summary") or {}
            total = summary.get("total_sessions", 0)
            completed = summary.get("completed_sessions", 0)
            rate = summary.get("completion_rate", 0.0)
            mins = summary.get("total_duration_minutes", 0.0)
            fav = summary.get("most_played_game") or "none yet"
            return self._wrap(
                f"Activity summary: {total} total game sessions with {completed} completed "
                f"({rate}% completion rate), {mins} total minutes played, and most played game: {fav}. "
                "Note: This reflects lifestyle engagement only and is not a clinical assessment."
            )

        if mode == "reminder_agent":
            reminders = payload.get("reminders") or []
            if payload.get("mutation_requested"):
                return self._wrap(
                    "I can read your caregiver-created reminders, but only an authorized caregiver can create, edit, or delete reminders."
                )
            if reminders:
                items = "; ".join(
                    f"{r['title']} ({r['scheduled_for'].replace('T', ' ')})"
                    for r in reminders[:4]
                )
                return self._wrap(
                    f"Here are your upcoming caregiver-set reminders (read-only): {items}."
                )
            return self._wrap("You do not have any upcoming reminders scheduled right now.")

        lower_msg = user_prompt.lower()
        if any(w in lower_msg for w in ["lonely", "alone", "sad"]):
            return self._wrap(
                "I'm right here with you. Whenever you'd like, we can talk about a verified family memory, check your day's reminders, or try a gentle cognitive game together."
            )

        if any(w in lower_msg for w in ["diagnose", "medication", "dosage", "medicine", "cure"]):
            return self._wrap(
                "MindBridge AI cannot provide medical diagnoses, treatment advice, or medication dosage instructions. Please consult your caregiver or healthcare professional."
            )

        return self._wrap(
            "Hello! I am glad to chat with you. You can ask about a caregiver-verified memory, ask for a gentle game suggestion, check your reminders, or simply talk."
        )

    def _wrap(self, text: str) -> LLMGenerationResult:
        return LLMGenerationResult(
            text=text,
            provider=self.provider_name,
            model=self.model_name,
            is_mock=True,
            provider_status=self.provider_status,
        )


def _heuristic_supervisor_decision(message: str, user_role: str) -> SupervisorDecision:
    """Deterministic fallback router used when LLM is unconfigured or structured call fails."""
    text = message.lower().strip()
    if not text or len(text) < 2:
        return SupervisorDecision(
            intent="clarification_needed",
            selected_agent="conversation_agent",
            confidence=0.6,
            reason="Short or unclear message routed to Conversation Agent for clarification.",
        )

    activity_kw = [
        "summary",
        "summarize",
        "activity",
        "weekly",
        "report",
        "analytics",
        "how many games",
        "participation",
        "completion rate",
        "duration",
        "सारांश",
        "गतिविधि",
        "রিপোর্ট",
        "সাৰাংশ",
    ]
    memory_kw = [
        "remember",
        "memory",
        "my hobby",
        "favourite",
        "favorite",
        "who is",
        "daughter",
        "son",
        "wife",
        "husband",
        "family",
        "childhood",
        "wedding",
        "hometown",
        "festival",
        "bihu",
        "tea",
        "worked",
        "school",
        "picnic",
        "gardening",
        "याद",
        "स्मृति",
        "शौक",
        "चाय",
        "बागवानी",
        "স্মৃতি",
        "শখ",
        "চাহ",
        "চখ",
        "সোঁৱৰণ",
        "নিংশিংবা",
        "গোसोखांनाय",
        "jingkynmaw",
        "gisik",
        "hriatrengna",
    ]
    game_kw = [
        "game",
        "play",
        "puzzle",
        "match",
        "sequence",
        "word",
        "picture",
        "recommend",
        "bored",
        "खेल",
        "खेलना",
        "খেলা",
        "খেল",
        "শান্নবা",
        "inkhel",
    ]
    reminder_kw = [
        "reminder",
        "remind",
        "schedule",
        "upcoming",
        "alarm",
        "appointment",
        "रिमाइंडर",
        "সময়",
        "রিমাইন্ডার",
        "সোঁৱৰণী",
        "রিমাইন্দর",
        "গোसोखांहोनाय",
        "jingpynkynmaw",
    ]

    if any(re.search(rf"\b{re.escape(k)}", text) or k in text for k in activity_kw):
        return SupervisorDecision(
            intent="activity_analysis",
            selected_agent="activity_agent",
            confidence=0.91,
            reason="Detected activity report or participation summary request.",
        )
    if any(k in text for k in reminder_kw):
        return SupervisorDecision(
            intent="reminder_inquiry",
            selected_agent="reminder_agent",
            confidence=0.92,
            reason="Detected reminder or daily schedule inquiry routed to read-only Reminder Agent.",
        )
    if any(k in text for k in memory_kw):
        return SupervisorDecision(
            intent="memory_recall",
            selected_agent="memory_rag_agent",
            confidence=0.93,
            reason="Detected personal reminiscence or life-history memory query.",
        )
    if any(k in text for k in game_kw):
        return SupervisorDecision(
            intent="game_recommendation",
            selected_agent="game_agent",
            confidence=0.9,
            reason="Detected request for cognitive engagement game recommendation.",
        )
    return SupervisorDecision(
        intent="general_conversation",
        selected_agent="conversation_agent",
        confidence=0.82,
        reason="General supportive conversation.",
    )


def build_llm_provider(settings: Settings) -> BaseLLMProvider:
    if settings.llm_provider == "gemini" and settings.gemini_api_key.strip():
        from langchain_google_genai import ChatGoogleGenerativeAI

        chat_model = ChatGoogleGenerativeAI(
            model=settings.gemini_model,
            google_api_key=settings.gemini_api_key.strip(),
            max_output_tokens=settings.llm_max_tokens,
            temperature=0.3,
        )
        return LangChainChatProvider(
            provider_name="gemini",
            model_name=settings.gemini_model,
            chat_model=chat_model,
            timeout_seconds=settings.llm_timeout_seconds,
        )

    if settings.llm_provider == "openai" and settings.openai_api_key.strip():
        from langchain_openai import ChatOpenAI

        chat_model = ChatOpenAI(
            model=settings.openai_model,
            api_key=settings.openai_api_key.strip(),
            max_tokens=settings.llm_max_tokens,
            temperature=0.3,
        )
        return LangChainChatProvider(
            provider_name="openai",
            model_name=settings.openai_model,
            chat_model=chat_model,
            timeout_seconds=settings.llm_timeout_seconds,
        )

    logger.warning(
        "LLM credentials not configured for provider=%s; using explicit LocalMockLLMProvider.",
        settings.llm_provider,
    )
    return LocalMockLLMProvider()
