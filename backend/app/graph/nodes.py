"""LangGraph nodes: Supervisor, 5 specialized agents, Safety Validation node, and Error Recovery."""

from __future__ import annotations

import re
from typing import Any

from app.core.logging import get_logger
from app.graph.prompts import (
    activity_system_prompt,
    conversation_system_prompt,
    game_system_prompt,
    get_safety_message,
    memory_rag_system_prompt,
    reminder_system_prompt,
)
from app.graph.state import AgentState
from app.services.llm_provider import BaseLLMProvider
from app.tools.activity_tools import (
    get_activity_history_fn,
    get_engagement_summary_fn,
)
from app.tools.game_tools import (
    get_available_games_fn,
    get_recent_game_activity_fn,
    recommend_cognitive_game_fn,
)
from app.tools.memory_tools import (
    get_memory_sources_fn,
    retrieve_memory_details_fn,
    search_verified_memories_fn,
)
from app.tools.registry import AuthorizedToolContext
from app.tools.reminder_tools import (
    get_reminder_details_fn,
    get_upcoming_reminders_fn,
)

logger = get_logger(__name__)

_AGENT_LABELS = {
    "conversation_agent": "Conversation Agent",
    "memory_rag_agent": "Memory RAG Agent",
    "game_agent": "Game Agent",
    "activity_agent": "Activity Agent",
    "reminder_agent": "Reminder Agent",
}


def build_graph_nodes(
    llm: BaseLLMProvider,
    tool_ctx: AuthorizedToolContext,
) -> dict[str, Any]:
    """Create LangGraph node callables bound to authorized tools and LLM provider."""

    async def supervisor_node(state: AgentState) -> dict[str, Any]:
        iterations = state.get("iterations", 0) + 1
        steps = ["User Query", "Supervisor Agent"]
        try:
            await tool_ctx.assert_patient_access(state["patient_id"])
            decision = await llm.classify_intent(
                message=state["user_message"],
                user_role=state["user_role"],
                language=state["language"],
                recent_context=state.get("recent_context", ""),
            )
            steps.append(_AGENT_LABELS.get(decision.selected_agent, "Conversation Agent"))
            return {
                "detected_intent": decision.intent,
                "selected_agent": decision.selected_agent,
                "routing_confidence": decision.confidence,
                "routing_reason": decision.reason,
                "pipeline_steps": steps,
                "iterations": iterations,
                "status": "in_progress",
            }
        except Exception as exc:
            logger.exception("Supervisor authorization or routing error")
            return {
                "iterations": iterations,
                "pipeline_steps": steps + ["Error Recovery"],
                "error": f"Supervisor authorization or routing error: {type(exc).__name__}",
                "status": "error",
            }

    async def conversation_node(state: AgentState) -> dict[str, Any]:
        iterations = state.get("iterations", 0) + 1
        steps = list(state.get("pipeline_steps", []))
        try:
            gen = await llm.generate_text(
                system_prompt=conversation_system_prompt(state["language"]),
                user_prompt=(
                    f"Conversation history:\n{state.get('recent_context', '')}\n\n"
                    f"User says: {state['user_message']}"
                ),
                context_payload={
                    "agent_type": "conversation_agent",
                    "language": state["language"],
                },
            )
            if gen.error or not gen.text:
                return {
                    "iterations": iterations,
                    "pipeline_steps": steps,
                    "error": gen.error or "Empty response from LLM provider.",
                    "llm_provider": gen.provider,
                    "llm_is_mock": gen.is_mock,
                    "llm_status": gen.provider_status,
                }

            return {
                "iterations": iterations,
                "pipeline_steps": steps,
                "final_response": gen.text,
                "status": "completed",
                "llm_provider": gen.provider,
                "llm_is_mock": gen.is_mock,
                "llm_status": gen.provider_status,
            }
        except Exception as exc:
            logger.exception("Conversation node error")
            return {
                "iterations": iterations,
                "pipeline_steps": steps,
                "error": f"Conversation agent failure: {type(exc).__name__}",
            }

    async def memory_rag_node(state: AgentState) -> dict[str, Any]:
        iterations = state.get("iterations", 0) + 1
        tools_executed = list(state.get("tools_executed", []))
        tool_results = dict(state.get("tool_results", {}))
        steps = list(state.get("pipeline_steps", []))

        try:
            search_out = await search_verified_memories_fn(
                tool_ctx,
                query=state["user_message"],
                top_k=4,
            )
            tools_executed.append("search_verified_memories")
            tool_results["search_verified_memories"] = search_out
            steps.append("Vector Search")

            memories = search_out.get("memories", [])
            retrieval_meta = search_out.get("retrieval_metadata", {})
            grounded_text = search_out.get("grounded_context", "")

            # Cross-lingual query translation assist ONLY if native embedding yielded 0 hits
            if (
                not memories
                and state.get("language", "en") != "en"
                and not llm.is_mock
            ):
                norm_res = await llm.generate_text(
                    system_prompt=(
                        "Translate the user's memory search query into concise English search keywords only. "
                        "Do not answer the question or invent facts; output strictly a short search phrase."
                    ),
                    user_prompt=state["user_message"],
                )
                translated_query = (norm_res.text or "").strip()
                if translated_query and len(translated_query) <= 200:
                    retry_out = await search_verified_memories_fn(
                        tool_ctx,
                        query=translated_query,
                        top_k=4,
                    )
                    if retry_out.get("memories"):
                        search_out = retry_out
                        memories = retry_out.get("memories", [])
                        retrieval_meta = {
                            **retry_out.get("retrieval_metadata", {}),
                            "cross_lingual_query_assist": True,
                        }
                        grounded_text = retry_out.get("grounded_context", "")
                        steps.append("Cross-Lingual Query Assist")

            if memories:
                top_id = memories[0]["memory_id"]
                detail_out = await retrieve_memory_details_fn(tool_ctx, memory_id=top_id)
                sources_out = await get_memory_sources_fn(
                    tool_ctx, memory_ids=[m["memory_id"] for m in memories]
                )
                tools_executed.extend(["retrieve_memory_details", "get_memory_sources"])
                tool_results["retrieve_memory_details"] = detail_out
                tool_results["get_memory_sources"] = sources_out
                steps.append("Context Retrieval")

            # Hard anti-hallucination guardrail when no caregiver-verified memory exists
            if not memories:
                fallback_msg = get_safety_message(
                    "no_verified_memory", state.get("language", "en")
                )
                return {
                    "iterations": iterations,
                    "tools_executed": tools_executed,
                    "tool_results": tool_results,
                    "pipeline_steps": steps + ["No Verified Match"],
                    "retrieved_memories": [],
                    "grounded_context_text": "",
                    "retrieval_metadata": retrieval_meta,
                    "final_response": fallback_msg,
                    "status": "completed",
                    "llm_provider": llm.provider_name,
                    "llm_is_mock": llm.is_mock,
                    "llm_status": llm.provider_status,
                }

            recent_ctx = (state.get("recent_context") or "").strip()
            ctx_prefix = f"Recent conversation:\n{recent_ctx}\n\n" if recent_ctx else ""
            gen = await llm.generate_text(
                system_prompt=memory_rag_system_prompt(state["language"]),
                user_prompt=(
                    f"{ctx_prefix}"
                    f"User question: {state['user_message']}\n\n"
                    f"Grounded Context:\n{grounded_text}"
                ),
                context_payload={
                    "agent_type": "memory_rag_agent",
                    "language": state["language"],
                    "retrieved_memories": memories,
                },
            )
            if gen.error or not gen.text:
                return {
                    "iterations": iterations,
                    "tools_executed": tools_executed,
                    "tool_results": tool_results,
                    "pipeline_steps": steps,
                    "retrieved_memories": memories,
                    "grounded_context_text": grounded_text,
                    "retrieval_metadata": retrieval_meta,
                    "error": gen.error or "Empty memory synthesis output.",
                }

            return {
                "iterations": iterations,
                "tools_executed": tools_executed,
                "tool_results": tool_results,
                "pipeline_steps": steps,
                "retrieved_memories": memories,
                "grounded_context_text": grounded_text,
                "retrieval_metadata": retrieval_meta,
                "final_response": gen.text,
                "status": "completed",
                "llm_provider": gen.provider,
                "llm_is_mock": gen.is_mock,
                "llm_status": gen.provider_status,
            }
        except Exception as exc:
            logger.exception("Memory RAG node error")
            return {
                "iterations": iterations,
                "tools_executed": tools_executed,
                "pipeline_steps": steps,
                "error": f"Memory RAG retrieval error: {type(exc).__name__}",
            }

    async def game_node(state: AgentState) -> dict[str, Any]:
        iterations = state.get("iterations", 0) + 1
        tools_executed = list(state.get("tools_executed", []))
        tool_results = dict(state.get("tool_results", {}))
        steps = list(state.get("pipeline_steps", []))

        try:
            avail = await get_available_games_fn(tool_ctx)
            history = await get_recent_game_activity_fn(tool_ctx, limit=8)
            rec = await recommend_cognitive_game_fn(tool_ctx)
            tools_executed.extend(
                [
                    "get_available_games",
                    "get_recent_game_activity",
                    "recommend_cognitive_game",
                ]
            )
            tool_results["get_available_games"] = avail
            tool_results["get_recent_game_activity"] = history
            tool_results["recommend_cognitive_game"] = rec
            steps.append("Game History & Catalog")

            recent_ctx = (state.get("recent_context") or "").strip()
            prompt_text = (
                f"Recent conversation:\n{recent_ctx}\n\nUser request: {state['user_message']}"
                if recent_ctx
                else state["user_message"]
            )
            gen = await llm.generate_text(
                system_prompt=game_system_prompt(state["language"]),
                user_prompt=prompt_text,
                context_payload={
                    "agent_type": "game_agent",
                    "language": state["language"],
                    "recommendation": rec.get("recommendation"),
                    "recent_sessions_count": len(history.get("sessions", [])),
                },
            )
            if gen.error or not gen.text:
                return {
                    "iterations": iterations,
                    "tools_executed": tools_executed,
                    "tool_results": tool_results,
                    "pipeline_steps": steps,
                    "error": gen.error or "Empty game recommendation output.",
                }

            return {
                "iterations": iterations,
                "tools_executed": tools_executed,
                "tool_results": tool_results,
                "pipeline_steps": steps,
                "final_response": gen.text,
                "status": "completed",
                "llm_provider": gen.provider,
                "llm_is_mock": gen.is_mock,
                "llm_status": gen.provider_status,
            }
        except Exception as exc:
            logger.exception("Game recommendation node error")
            return {
                "iterations": iterations,
                "tools_executed": tools_executed,
                "pipeline_steps": steps,
                "error": f"Game recommendation failure: {type(exc).__name__}",
            }

    async def activity_node(state: AgentState) -> dict[str, Any]:
        iterations = state.get("iterations", 0) + 1
        tools_executed = list(state.get("tools_executed", []))
        tool_results = dict(state.get("tool_results", {}))
        steps = list(state.get("pipeline_steps", []))

        try:
            history = await get_activity_history_fn(tool_ctx, period_days=7)
            summary = await get_engagement_summary_fn(tool_ctx, period_days=7)
            tools_executed.extend(
                ["get_activity_history", "get_engagement_summary"]
            )
            tool_results["get_activity_history"] = history
            tool_results["get_engagement_summary"] = summary
            steps.append("Engagement Aggregation")

            recent_ctx = (state.get("recent_context") or "").strip()
            prompt_text = (
                f"Recent conversation:\n{recent_ctx}\n\nUser request: {state['user_message']}"
                if recent_ctx
                else state["user_message"]
            )
            gen = await llm.generate_text(
                system_prompt=activity_system_prompt(state["language"]),
                user_prompt=prompt_text,
                context_payload={
                    "agent_type": "activity_agent",
                    "language": state["language"],
                    "activity_summary": summary.get("summary"),
                },
            )
            if gen.error or not gen.text:
                return {
                    "iterations": iterations,
                    "tools_executed": tools_executed,
                    "tool_results": tool_results,
                    "pipeline_steps": steps,
                    "error": gen.error or "Empty activity summary output.",
                }

            return {
                "iterations": iterations,
                "tools_executed": tools_executed,
                "tool_results": tool_results,
                "pipeline_steps": steps,
                "final_response": gen.text,
                "status": "completed",
                "llm_provider": gen.provider,
                "llm_is_mock": gen.is_mock,
                "llm_status": gen.provider_status,
            }
        except Exception as exc:
            logger.exception("Activity analysis node error")
            return {
                "iterations": iterations,
                "tools_executed": tools_executed,
                "pipeline_steps": steps,
                "error": f"Activity analysis failure: {type(exc).__name__}",
            }

    async def reminder_node(state: AgentState) -> dict[str, Any]:
        iterations = state.get("iterations", 0) + 1
        tools_executed = list(state.get("tools_executed", []))
        tool_results = dict(state.get("tool_results", {}))
        steps = list(state.get("pipeline_steps", []))

        try:
            upcoming = await get_upcoming_reminders_fn(tool_ctx)
            tools_executed.append("get_upcoming_reminders")
            tool_results["get_upcoming_reminders"] = upcoming

            reminders = upcoming.get("reminders", [])
            if reminders:
                detail = await get_reminder_details_fn(
                    tool_ctx, reminder_id=reminders[0]["id"]
                )
                tools_executed.append("get_reminder_details")
                tool_results["get_reminder_details"] = detail

            steps.append("Read-Only Reminder Lookup")

            lower = state["user_message"].lower()
            mutation_verbs = (
                "add",
                "create",
                "new",
                "set",
                "schedule",
                "remind",
                "change",
                "edit",
                "update",
                "modify",
                "reschedule",
                "postpone",
                "snooze",
                "delete",
                "remove",
                "cancel",
                "stop",
                "turn off",
                "mark taken",
                "dosage",
            )
            mutation_requested = any(
                re.search(rf"\b{re.escape(v)}\b", lower) for v in mutation_verbs
            ) and not re.search(
                r"\b(what|when|list|show|upcoming|check|any|have|do i have|tell me about)\b",
                lower,
            )
            multilingual_mutation = any(
                phrase in lower
                for phrase in (
                    "add ",
                    "create ",
                    "set a reminder",
                    "remind me ",
                    "change my",
                    "edit ",
                    "update ",
                    "modify ",
                    "reschedule",
                    "postpone",
                    "snooze",
                    "delete ",
                    "remove ",
                    "cancel ",
                    "turn off",
                    "dosage",
                    "बना",
                    "बदल",
                    "हटा",
                    "যোগ কৰ",
                    "সলনি কৰ",
                    "মচি",
                    "তৈরি কর",
                    "যোগ কর",
                    "পরিবর্তন",
                    "মুছে ফেল",
                    "হোংদোক",
                    "লৌথোক",
                    "सोलाय",
                    "हुखो",
                    "thlak",
                    "paih",
                    "pynkylla",
                    "pyndam",
                )
            )
            if mutation_requested or multilingual_mutation:
                return {
                    "iterations": iterations,
                    "tools_executed": tools_executed,
                    "tool_results": tool_results,
                    "pipeline_steps": steps,
                    "final_response": get_safety_message(
                        "reminder_mutation_refused", state.get("language", "en")
                    ),
                    "status": "completed",
                    "llm_provider": llm.provider_name,
                    "llm_is_mock": llm.is_mock,
                    "llm_status": llm.provider_status,
                }

            recent_ctx = (state.get("recent_context") or "").strip()
            prompt_text = (
                f"Recent conversation:\n{recent_ctx}\n\nUser request: {state['user_message']}"
                if recent_ctx
                else state["user_message"]
            )
            gen = await llm.generate_text(
                system_prompt=reminder_system_prompt(state["language"]),
                user_prompt=prompt_text,
                context_payload={
                    "agent_type": "reminder_agent",
                    "language": state["language"],
                    "reminders": reminders,
                    "mutation_requested": False,
                },
            )
            if gen.error or not gen.text:
                return {
                    "iterations": iterations,
                    "tools_executed": tools_executed,
                    "tool_results": tool_results,
                    "pipeline_steps": steps,
                    "error": gen.error or "Empty reminder agent output.",
                }

            return {
                "iterations": iterations,
                "tools_executed": tools_executed,
                "tool_results": tool_results,
                "pipeline_steps": steps,
                "final_response": gen.text,
                "status": "completed",
                "llm_provider": gen.provider,
                "llm_is_mock": gen.is_mock,
                "llm_status": gen.provider_status,
            }
        except Exception as exc:
            logger.exception("Reminder node error")
            return {
                "iterations": iterations,
                "tools_executed": tools_executed,
                "pipeline_steps": steps,
                "error": f"Reminder agent failure: {type(exc).__name__}",
            }

    async def safety_validation_node(state: AgentState) -> dict[str, Any]:
        """Dedicated Safety / Validation Node enforcing authorization, non-clinical boundaries, and grounding."""
        iterations = state.get("iterations", 0) + 1
        steps = list(state.get("pipeline_steps", []))
        steps.append("Safety Validation")

        try:
            await tool_ctx.assert_patient_access(state["patient_id"])
            reply = (state.get("final_response") or "").strip()

            # Prevent unsupported memory claims if Memory RAG found 0 verified records
            if (
                state.get("selected_agent") == "memory_rag_agent"
                and not state.get("retrieved_memories")
            ):
                reply = get_safety_message(
                    "no_verified_memory", state.get("language", "en")
                )

            # Guard against accidental medical diagnosis / dosage prescriptions
            forbidden_clinical = re.search(
                r"\b(you have dementia|you have alzheimer|diagnose you with|clinical diagnosis|prescribe|stop (your|taking) medication|take \d+\s?(mg|pill|pills|tablet|tablets|dose))\b",
                reply.lower(),
            )
            if forbidden_clinical:
                reply = get_safety_message(
                    "clinical_blocked", state.get("language", "en")
                )

            response_label = (
                "Mock Dev Response" if state.get("llm_is_mock") else "Gemini Response"
            )
            if state.get("llm_provider") == "openai":
                response_label = "OpenAI Response"
            steps.append(response_label)

            return {
                "iterations": iterations,
                "final_response": reply,
                "pipeline_steps": steps,
                "safety_passed": True,
                "safety_notes": "Authorization, non-clinical guardrails, and grounding validated.",
            }
        except Exception as exc:
            logger.exception("Safety validation failed")
            return {
                "iterations": iterations,
                "pipeline_steps": steps,
                "safety_passed": False,
                "error": f"Safety validation blocked response: {type(exc).__name__}",
            }

    async def error_recovery_node(state: AgentState) -> dict[str, Any]:
        steps = list(state.get("pipeline_steps", []))
        if "Error Recovery" not in steps:
            steps.append("Error Recovery")
        return {
            "final_response": get_safety_message(
                "error_recovery", state.get("language", "en")
            ),
            "pipeline_steps": steps,
            "safety_passed": False if state.get("safety_passed") is False else True,
            "status": "fallback_recovered",
            "llm_provider": state.get("llm_provider", llm.provider_name),
            "llm_is_mock": state.get("llm_is_mock", llm.is_mock),
            "llm_status": state.get("llm_status", llm.provider_status),
        }

    return {
        "supervisor": supervisor_node,
        "conversation_agent": conversation_node,
        "memory_rag_agent": memory_rag_node,
        "game_agent": game_node,
        "activity_agent": activity_node,
        "reminder_agent": reminder_node,
        "safety_validation": safety_validation_node,
        "error_recovery": error_recovery_node,
    }
