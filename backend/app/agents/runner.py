"""Agent runner service invoking the compiled MindBridge AI LangGraph workflow."""

import time
import uuid
from typing import Any

from bson import ObjectId

from app.graph.state import AgentState
from app.graph.workflow import compile_mindbridge_graph
from app.models.collections import (
    AGENT_EXECUTION_LOGS_COLLECTION,
    serialize_doc,
    utcnow,
)
from app.schemas.agent import (
    AgentChatRequest,
    AgentChatResponse,
    AgentExecutionSummary,
    GroundedMemorySource,
)
from app.security.dependencies import AuthenticatedUser, resolve_authorized_patient_id
from app.services.analytics_service import AnalyticsService
from app.services.conversation_service import ConversationService
from app.services.game_service import GameService
from app.services.llm_provider import BaseLLMProvider
from app.services.reminder_service import ReminderService
from app.tools.registry import AuthorizedToolContext
from app.vectorstore.base import BaseVectorStore


class AgentRunnerService:
    def __init__(
        self,
        db: Any,
        llm_provider: BaseLLMProvider,
        vector_store: BaseVectorStore,
    ) -> None:
        self.db = db
        self.llm_provider = llm_provider
        self.vector_store = vector_store
        self.conversation_service = ConversationService(db)
        self.game_service = GameService(db)
        self.analytics_service = AnalyticsService(db)
        self.reminder_service = ReminderService(db)

    async def chat(
        self,
        user: AuthenticatedUser,
        payload: AgentChatRequest,
    ) -> AgentChatResponse:
        start = time.perf_counter()
        patient_id = await resolve_authorized_patient_id(
            user, payload.patient_id, self.db
        )
        language = payload.language or user.preferred_language or "en"

        conv = await self.conversation_service.get_or_create_conversation(
            user=user,
            patient_id=patient_id,
            conversation_id=payload.conversation_id,
            language=language,
            initial_title=payload.message.strip(),
        )
        conversation_id = str(conv["_id"])

        recent_msgs = conv.get("messages", [])[-6:]
        recent_context = "\n".join(
            f"{m.get('role', 'user')}: {m.get('content', '')}" for m in recent_msgs
        )

        tool_ctx = AuthorizedToolContext(
            db=self.db,
            user=user,
            patient_id=patient_id,
            vector_store=self.vector_store,
            game_service=self.game_service,
            analytics_service=self.analytics_service,
            reminder_service=self.reminder_service,
        )
        compiled_graph = compile_mindbridge_graph(
            llm=self.llm_provider,
            tool_ctx=tool_ctx,
        )

        initial_state: AgentState = {
            "user_id": user.user_id,
            "user_role": "caregiver" if user.role == "caregiver" else "patient",
            "patient_id": patient_id,
            "conversation_id": conversation_id,
            "language": language,
            "user_message": payload.message.strip(),
            "recent_context": recent_context,
            "detected_intent": "",
            "selected_agent": "",
            "routing_confidence": 0.0,
            "routing_reason": "",
            "relevant_context": {},
            "grounded_context_text": "",
            "retrieved_memories": [],
            "retrieval_metadata": {},
            "tool_results": {},
            "tools_executed": [],
            "pipeline_steps": ["User Query"],
            "safety_passed": False,
            "safety_notes": "",
            "final_response": "",
            "error": None,
            "iterations": 0,
            "max_iterations": 6,
            "status": "in_progress",
            "llm_provider": self.llm_provider.provider_name,
            "llm_is_mock": self.llm_provider.is_mock,
            "llm_status": self.llm_provider.provider_status,
        }

        final_state = await compiled_graph.ainvoke(
            initial_state,
            config={"configurable": {"thread_id": conversation_id}},
        )
        latency_ms = round((time.perf_counter() - start) * 1000.0, 2)

        reply = final_state.get("final_response") or (
            "I am here to help. Could you please rephrase that?"
        )
        selected_agent = final_state.get("selected_agent") or "conversation_agent"
        detected_intent = final_state.get("detected_intent") or "general_conversation"

        await self.conversation_service.append_turn(
            conversation_id=conversation_id,
            user_message=payload.message.strip(),
            assistant_message=reply,
            agent_name=selected_agent,
            detected_intent=detected_intent,
        )

        grounded_sources = [
            GroundedMemorySource(
                memory_id=m["memory_id"],
                title=m["title"],
                category=m.get("category", "family"),
                score=float(m.get("score", 0.0)),
                event_date=m.get("event_date"),
                is_synthetic_demo=bool(m.get("is_synthetic_demo", False)),
            )
            for m in final_state.get("retrieved_memories", [])
        ]

        trace_id = str(uuid.uuid4())
        summary = AgentExecutionSummary(
            trace_id=trace_id,
            detected_intent=detected_intent,
            selected_agent=selected_agent,
            tools_executed=final_state.get("tools_executed", []),
            pipeline_steps=final_state.get("pipeline_steps", []),
            safety_passed=bool(final_state.get("safety_passed", True)),
            retrieval_performed=bool(
                final_state.get("retrieval_metadata", {}).get("retrieval_performed", False)
            ),
            retrieval_metadata=final_state.get("retrieval_metadata", {}),
            grounded_sources=grounded_sources,
            iterations=int(final_state.get("iterations", 1)),
            status=final_state.get("status", "completed"),
            latency_ms=latency_ms,
            llm_provider=final_state.get("llm_provider", self.llm_provider.provider_name),
            llm_is_mock=bool(final_state.get("llm_is_mock", self.llm_provider.is_mock)),
            llm_status=final_state.get("llm_status", self.llm_provider.provider_status),
        )

        # Store sanitized telemetry only (no raw user prompt or memory body)
        await self.db[AGENT_EXECUTION_LOGS_COLLECTION].insert_one(
            {
                "trace_id": trace_id,
                "patient_id": ObjectId(patient_id),
                "actor_id": ObjectId(user.user_id),
                "actor_role": user.role,
                "conversation_id": ObjectId(conversation_id),
                "detected_intent": summary.detected_intent,
                "selected_agent": summary.selected_agent,
                "tools_executed": summary.tools_executed,
                "pipeline_steps": summary.pipeline_steps,
                "safety_passed": summary.safety_passed,
                "retrieval_performed": summary.retrieval_performed,
                "retrieval_metadata": summary.retrieval_metadata,
                "grounded_source_ids": [s.memory_id for s in grounded_sources],
                "iterations": summary.iterations,
                "status": summary.status,
                "latency_ms": summary.latency_ms,
                "llm_provider": summary.llm_provider,
                "llm_is_mock": summary.llm_is_mock,
                "llm_status": summary.llm_status,
                "created_at": utcnow(),
            }
        )

        return AgentChatResponse(
            conversation_id=conversation_id,
            patient_id=patient_id,
            reply=reply,
            language=language,
            execution_summary=summary,
        )

    async def list_execution_logs(
        self,
        user: AuthenticatedUser,
        patient_id: str | None = None,
        limit: int = 20,
    ) -> list[dict[str, Any]]:
        resolved_id = await resolve_authorized_patient_id(user, patient_id, self.db)
        docs = (
            await self.db[AGENT_EXECUTION_LOGS_COLLECTION]
            .find({"patient_id": ObjectId(resolved_id)})
            .sort("created_at", -1)
            .limit(limit)
            .to_list(length=limit)
        )
        return [serialize_doc(d) for d in docs if d]
