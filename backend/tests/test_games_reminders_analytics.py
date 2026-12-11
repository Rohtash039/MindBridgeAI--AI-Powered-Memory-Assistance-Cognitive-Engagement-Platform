"""Tests for cognitive games, caregiver-only reminder mutations, and analytics."""

import pytest


@pytest.mark.asyncio
async def test_games_reminders_and_analytics_flows(client):
    reg = await client.post(
        "/api/v1/auth/register-caregiver",
        json={
            "full_name": "Game Caregiver",
            "email": "game_cg@example.com",
            "password": "Password123!",
        },
    )
    cg_token = reg.json()["access_token"]
    patient = (
        await client.post(
            "/api/v1/patients",
            headers={"Authorization": f"Bearer {cg_token}"},
            json={
                "full_name": "Game Elder",
                "patient_code": "GME101",
                "pin": "9988",
                "age": 71,
            },
        )
    ).json()
    p_token = (
        await client.post(
            "/api/v1/auth/login-patient",
            json={"patient_code": "GME101", "pin": "9988"},
        )
    ).json()["access_token"]

    # 1. Start and complete two cognitive game sessions
    s1 = (
        await client.post(
            "/api/v1/games/sessions",
            headers={"Authorization": f"Bearer {p_token}"},
            json={"game_type": "memory_match", "difficulty": "easy"},
        )
    ).json()
    c1 = (
        await client.post(
            f"/api/v1/games/sessions/{s1['id']}/complete",
            headers={"Authorization": f"Bearer {p_token}"},
            json={
                "completed": True,
                "interrupted": False,
                "attempts": 6,
                "correct_matches": 4,
                "total_items": 4,
                "duration_seconds": 90,
            },
        )
    ).json()
    assert c1["status"] == "completed"

    # 2. Analytics summary reflects the completed session
    summary = (
        await client.get(
            f"/api/v1/analytics/summary?patient_id={patient['id']}",
            headers={"Authorization": f"Bearer {cg_token}"},
        )
    ).json()
    assert summary["total_sessions"] == 1
    assert summary["completed_sessions"] == 1
    assert summary["completion_rate"] == 100.0
    assert summary["most_played_game"] == "memory_match"

    # 3. Reminders: caregiver can create, patient can read, patient CANNOT mutate
    rem = await client.post(
        "/api/v1/reminders",
        headers={"Authorization": f"Bearer {cg_token}"},
        json={
            "patient_id": patient["id"],
            "title": "Morning Tea & Stretch",
            "category": "daily_routine",
            "scheduled_for": "2026-12-02T08:30",
            "recurrence": "daily",
        },
    )
    assert rem.status_code == 201
    rem_id = rem.json()["id"]

    p_list = await client.get(
        "/api/v1/reminders",
        headers={"Authorization": f"Bearer {p_token}"},
    )
    assert len(p_list.json()) == 1

    # Patient mutation blocked
    p_mutate = await client.post(
        "/api/v1/reminders",
        headers={"Authorization": f"Bearer {p_token}"},
        json={
            "patient_id": patient["id"],
            "title": "Self Medication Change",
            "category": "medication_note",
            "scheduled_for": "2026-12-02T10:00",
        },
    )
    assert p_mutate.status_code == 403

    p_del = await client.delete(
        f"/api/v1/reminders/{rem_id}",
        headers={"Authorization": f"Bearer {p_token}"},
    )
    assert p_del.status_code == 403
