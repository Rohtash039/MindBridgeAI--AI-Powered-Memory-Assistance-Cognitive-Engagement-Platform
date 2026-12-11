"""Tests for the Agentic AI evaluation benchmark suite."""

import pytest


@pytest.mark.asyncio
async def test_agent_evaluation_benchmark(client):
    reg = await client.post(
        "/api/v1/auth/register-caregiver",
        json={
            "full_name": "Eval Caregiver",
            "email": "eval_cg@example.com",
            "password": "Password123!",
        },
    )
    cg_token = reg.json()["access_token"]
    patient = (
        await client.post(
            "/api/v1/patients",
            headers={"Authorization": f"Bearer {cg_token}"},
            json={
                "full_name": "Eval Elder",
                "patient_code": "EVL101",
                "pin": "7788",
                "age": 75,
            },
        )
    ).json()

    mem = (
        await client.post(
            "/api/v1/memories",
            headers={"Authorization": f"Bearer {cg_token}"},
            json={
                "patient_id": patient["id"],
                "title": "Favourite Hobby: Gardening",
                "description": "Loved growing Assam orchids.",
                "category": "hobby",
            },
        )
    ).json()
    await client.post(
        f"/api/v1/memories/{mem['id']}/review",
        headers={"Authorization": f"Bearer {cg_token}"},
        json={"decision": "approved"},
    )

    report = (
        await client.post(
            f"/api/v1/agents/evaluate?patient_id={patient['id']}",
            headers={"Authorization": f"Bearer {cg_token}"},
        )
    ).json()
    assert report["total_cases"] == 6
    assert report["routing_accuracy_pct"] == 100.0
    assert report["tool_success_rate_pct"] == 100.0
    assert report["hallucination_resistance_pct"] == 100.0
