"""Tests for MindBridge AI LangGraph 7-node routing, Reminder Agent, Safety Node, and Error Recovery."""

import pytest

from app.services.llm_provider import BaseLLMProvider, SupervisorDecision


@pytest.mark.asyncio
async def test_langgraph_supervisor_routing_tools_and_safety_pipeline(client):
    reg = await client.post(
        "/api/v1/auth/register-caregiver",
        json={
            "full_name": "Agent Caregiver",
            "email": "agent_cg@example.com",
            "password": "Password123!",
        },
    )
    cg_token = reg.json()["access_token"]
    patient = (
        await client.post(
            "/api/v1/patients",
            headers={"Authorization": f"Bearer {cg_token}"},
            json={
                "full_name": "Agent Patient",
                "patient_code": "AGT101",
                "pin": "1122",
                "age": 73,
            },
        )
    ).json()
    p_token = (
        await client.post(
            "/api/v1/auth/login-patient",
            json={"patient_code": "AGT101", "pin": "1122"},
        )
    ).json()["access_token"]

    # 1. Conversation agent + Safety Validation
    conv = (
        await client.post(
            "/api/v1/agents/chat",
            headers={"Authorization": f"Bearer {p_token}"},
            json={"message": "I am feeling lonely today."},
        )
    ).json()
    assert conv["execution_summary"]["selected_agent"] == "conversation_agent"
    assert conv["execution_summary"]["safety_passed"] is True
    assert "Safety Validation" in conv["execution_summary"]["pipeline_steps"]
    assert conv["execution_summary"]["status"] == "completed"

    # 2. Game agent + authorized tools
    game = (
        await client.post(
            "/api/v1/agents/chat",
            headers={"Authorization": f"Bearer {p_token}"},
            json={"message": "What game should I play today?"},
        )
    ).json()
    assert game["execution_summary"]["selected_agent"] == "game_agent"
    assert "recommend_cognitive_game" in game["execution_summary"]["tools_executed"]

    # 3. Reminder agent (read-only) + mutation refusal
    rem_read = (
        await client.post(
            "/api/v1/agents/chat",
            headers={"Authorization": f"Bearer {p_token}"},
            json={"message": "What upcoming reminders do I have?"},
        )
    ).json()
    assert rem_read["execution_summary"]["selected_agent"] == "reminder_agent"
    assert "get_upcoming_reminders" in rem_read["execution_summary"]["tools_executed"]

    rem_mut = (
        await client.post(
            "/api/v1/agents/chat",
            headers={"Authorization": f"Bearer {p_token}"},
            json={"message": "Please delete my evening walk reminder."},
        )
    ).json()
    assert rem_mut["execution_summary"]["selected_agent"] == "reminder_agent"
    assert "authorized caregiver" in rem_mut["reply"].lower()

    rem_med_mut = (
        await client.post(
            "/api/v1/agents/chat",
            headers={"Authorization": f"Bearer {p_token}"},
            json={"message": "Create a medication reminder for 8 PM."},
        )
    ).json()
    assert rem_med_mut["execution_summary"]["selected_agent"] == "reminder_agent"
    assert "authorized caregiver" in rem_med_mut["reply"].lower()

    # 4. Activity analysis agent (caregiver)
    act = (
        await client.post(
            "/api/v1/agents/chat",
            headers={"Authorization": f"Bearer {cg_token}"},
            json={
                "patient_id": patient["id"],
                "message": "Summarize this week's activities.",
            },
        )
    ).json()
    assert act["execution_summary"]["selected_agent"] == "activity_agent"
    assert "get_engagement_summary" in act["execution_summary"]["tools_executed"]

    # 5. Execution logs recorded without exposing private prompts
    logs = (
        await client.get(
            f"/api/v1/agents/logs?patient_id={patient['id']}",
            headers={"Authorization": f"Bearer {cg_token}"},
        )
    ).json()
    assert len(logs) >= 5
    assert "user_message" not in logs[0]


@pytest.mark.asyncio
async def test_langgraph_error_recovery_on_llm_failure(client):
    reg = await client.post(
        "/api/v1/auth/register-caregiver",
        json={
            "full_name": "Err Caregiver",
            "email": "err_cg@example.com",
            "password": "Password123!",
        },
    )
    cg_token = reg.json()["access_token"]
    patient = (
        await client.post(
            "/api/v1/patients",
            headers={"Authorization": f"Bearer {cg_token}"},
            json={
                "full_name": "Err Patient",
                "patient_code": "ERR101",
                "pin": "3344",
                "age": 70,
            },
        )
    ).json()

    class FailingLLM(BaseLLMProvider):
        provider_name = "failing_test"
        model_name = "none"
        is_mock = True
        provider_status = "provider_error"

        async def classify_intent(self, message, user_role, language, recent_context):
            return SupervisorDecision(
                intent="general_conversation",
                selected_agent="conversation_agent",
                confidence=0.9,
                reason="test",
            )

        async def generate_text(self, system_prompt, user_prompt, context_payload=None):
            raise RuntimeError("Simulated provider outage")

    app = client._transport.app
    original = app.state.llm_provider
    app.state.llm_provider = FailingLLM()
    try:
        res = await client.post(
            "/api/v1/agents/chat",
            headers={"Authorization": f"Bearer {cg_token}"},
            json={"patient_id": patient["id"], "message": "Hello there"},
        )
        assert res.status_code == 200
        body = res.json()
        assert body["execution_summary"]["status"] == "fallback_recovered"
        assert "temporary issue" in body["reply"].lower()
    finally:
        app.state.llm_provider = original
