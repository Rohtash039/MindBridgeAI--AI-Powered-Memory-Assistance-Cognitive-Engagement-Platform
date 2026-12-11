"""Comprehensive security boundary, patient memory lifecycle, agent guardrail, and game tests."""

from datetime import UTC, datetime, timedelta

import jwt as pyjwt
import pytest
from bson import ObjectId

from app.core.config import Settings
from app.core.exceptions import AppError
from app.main import create_app
from app.security.encryption import FieldEncryptor


def test_production_startup_rejects_default_secrets():
    with pytest.raises(RuntimeError, match="JWT_SECRET_KEY"):
        create_app(
            Settings(
                ENVIRONMENT="production",
                MONGODB_URI="",
                LLM_PROVIDER="mock",
                JWT_SECRET_KEY="change-me-to-a-secure-random-jwt-secret-key-min-32-chars",
                ENCRYPTION_KEY="valid-production-32-byte-key-here!!",
            )
        )


def test_field_encryptor_rejects_corrupted_ciphertext_safely():
    encryptor = FieldEncryptor("unit-test-encryption-secret-32b!")
    with pytest.raises(AppError) as exc_info:
        encryptor.decrypt("not-valid-cipher-payload!!!")
    assert exc_info.value.status_code == 500
    assert exc_info.value.code == "DECRYPTION_FAILED"


@pytest.mark.asyncio
async def test_unauthenticated_expired_and_tampered_tokens_rejected(client):
    protected_gets = [
        "/api/v1/auth/me",
        "/api/v1/patients",
        "/api/v1/memories",
        "/api/v1/reminders",
        "/api/v1/games/sessions",
        "/api/v1/analytics/summary",
        "/api/v1/conversations",
    ]
    for path in protected_gets:
        resp = await client.get(path)
        assert resp.status_code == 401, f"Expected 401 on {path}"

    # Expired token rejected
    settings = client._transport.app.state.settings
    expired_token = pyjwt.encode(
        {
            "sub": str(ObjectId()),
            "role": "caregiver",
            "iat": int((datetime.now(UTC) - timedelta(hours=3)).timestamp()),
            "exp": int((datetime.now(UTC) - timedelta(hours=1)).timestamp()),
        },
        settings.jwt_secret_key,
        algorithm=settings.jwt_algorithm,
    )
    exp_resp = await client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {expired_token}"},
    )
    assert exp_resp.status_code == 401

    # Tampered signature rejected
    bad_resp = await client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {expired_token}tampered"},
    )
    assert bad_resp.status_code == 401


@pytest.mark.asyncio
async def test_pin_reset_clears_lockout_and_duplicate_checks(client):
    reg = await client.post(
        "/api/v1/auth/register-caregiver",
        json={
            "full_name": "Sec Caregiver",
            "email": "sec_cg@example.com",
            "password": "StrongPassword123!",
        },
    )
    assert reg.status_code == 201
    cg_token = reg.json()["access_token"]

    # Duplicate email returns 409
    dup_cg = await client.post(
        "/api/v1/auth/register-caregiver",
        json={
            "full_name": "Sec Caregiver Dup",
            "email": "sec_cg@example.com",
            "password": "StrongPassword123!",
        },
    )
    assert dup_cg.status_code == 409

    # GET /auth/me returns caregiver context
    me = await client.get(
        "/api/v1/auth/me", headers={"Authorization": f"Bearer {cg_token}"}
    )
    assert me.status_code == 200
    assert me.json()["role"] == "caregiver"

    # Provision patient
    p = (
        await client.post(
            "/api/v1/patients",
            headers={"Authorization": f"Bearer {cg_token}"},
            json={
                "full_name": "Lockout Test Elder",
                "patient_code": "LCK101",
                "pin": "1111",
                "age": 73,
            },
        )
    ).json()

    # Lock out PIN with 3 failed attempts
    for _ in range(2):
        r = await client.post(
            "/api/v1/auth/login-patient",
            json={"patient_code": "LCK101", "pin": "0000"},
        )
        assert r.status_code == 401
    locked = await client.post(
        "/api/v1/auth/login-patient",
        json={"patient_code": "LCK101", "pin": "0000"},
    )
    assert locked.status_code == 429

    # Caregiver resets PIN -> lockout cleared and new PIN works immediately
    patch = await client.patch(
        f"/api/v1/patients/{p['id']}",
        headers={"Authorization": f"Bearer {cg_token}"},
        json={"new_pin": "2222"},
    )
    assert patch.status_code == 200

    unlocked = await client.post(
        "/api/v1/auth/login-patient",
        json={"patient_code": "LCK101", "pin": "2222"},
    )
    assert unlocked.status_code == 200


@pytest.mark.asyncio
async def test_patient_memory_submission_approval_rejection_and_rag_lifecycle(client):
    reg = await client.post(
        "/api/v1/auth/register-caregiver",
        json={
            "full_name": "Flow Caregiver",
            "email": "flow_cg@example.com",
            "password": "Password123!",
        },
    )
    cg_token = reg.json()["access_token"]

    p1 = (
        await client.post(
            "/api/v1/patients",
            headers={"Authorization": f"Bearer {cg_token}"},
            json={
                "full_name": "Flow Patient One",
                "patient_code": "FLW101",
                "pin": "1234",
                "age": 76,
            },
        )
    ).json()
    p2 = (
        await client.post(
            "/api/v1/patients",
            headers={"Authorization": f"Bearer {cg_token}"},
            json={
                "full_name": "Flow Patient Two",
                "patient_code": "FLW102",
                "pin": "5678",
                "age": 77,
            },
        )
    ).json()

    p1_token = (
        await client.post(
            "/api/v1/auth/login-patient",
            json={"patient_code": "FLW101", "pin": "1234"},
        )
    ).json()["access_token"]

    # Patient CANNOT submit memory for another patient (IDOR check)
    cross_submit = await client.post(
        "/api/v1/memories",
        headers={"Authorization": f"Bearer {p1_token}"},
        json={
            "patient_id": p2["id"],
            "title": "Cross patient exploit",
            "description": "Should be blocked cleanly.",
            "category": "family",
        },
    )
    assert cross_submit.status_code == 403

    # Patient submits own memory -> forced into pending & NOT indexed
    submitted = await client.post(
        "/api/v1/memories",
        headers={"Authorization": f"Bearer {p1_token}"},
        json={
            "patient_id": p1["id"],
            "title": "Favourite Hobby: River Fishing",
            "description": "Used to go morning river fishing along the Brahmaputra.",
            "category": "hobby",
            "language": "en",
        },
    )
    assert submitted.status_code == 201
    mem_id = submitted.json()["id"]
    assert submitted.json()["status"] == "pending"
    assert submitted.json()["is_verified_by_caregiver"] is False
    assert submitted.json()["embedding_indexed"] is False

    # Patient cannot self-approve their pending memory
    self_approve = await client.post(
        f"/api/v1/memories/{mem_id}/review",
        headers={"Authorization": f"Bearer {p1_token}"},
        json={"decision": "approved"},
    )
    assert self_approve.status_code == 403

    # Patient default GET /memories returns approved only (excludes pending);
    # status=pending returns only patient's own submitted pending items
    approved_list = await client.get(
        "/api/v1/memories",
        headers={"Authorization": f"Bearer {p1_token}"},
    )
    assert approved_list.json()["total"] == 0
    own_pending = await client.get(
        "/api/v1/memories?status=pending",
        headers={"Authorization": f"Bearer {p1_token}"},
    )
    assert own_pending.json()["total"] == 1

    # RAG must exclude pending memory before approval
    chat_pending = (
        await client.post(
            "/api/v1/agents/chat",
            headers={"Authorization": f"Bearer {p1_token}"},
            json={"message": "What was my favourite hobby river fishing?"},
        )
    ).json()
    assert chat_pending["execution_summary"]["grounded_sources"] == []

    # Caregiver approves -> indexed & retrievable
    approved = (
        await client.post(
            f"/api/v1/memories/{mem_id}/review",
            headers={"Authorization": f"Bearer {cg_token}"},
            json={"decision": "approved", "review_note": "Confirmed by family"},
        )
    ).json()
    assert approved["status"] == "approved"
    assert approved["embedding_indexed"] is True

    chat_approved = (
        await client.post(
            "/api/v1/agents/chat",
            headers={"Authorization": f"Bearer {p1_token}"},
            json={"message": "What was my favourite hobby river fishing?"},
        )
    ).json()
    assert len(chat_approved["execution_summary"]["grounded_sources"]) >= 1
    assert "brahmaputra" in chat_approved["reply"].lower()

    # Caregiver later rejects approved memory -> vector index cleared & excluded from RAG
    rejected = (
        await client.post(
            f"/api/v1/memories/{mem_id}/review",
            headers={"Authorization": f"Bearer {cg_token}"},
            json={"decision": "rejected", "review_note": "Deprecated draft"},
        )
    ).json()
    assert rejected["status"] == "rejected"
    assert rejected["embedding_indexed"] is False

    chat_rejected = (
        await client.post(
            "/api/v1/agents/chat",
            headers={"Authorization": f"Bearer {p1_token}"},
            json={"message": "What was my favourite hobby river fishing?"},
        )
    ).json()
    assert chat_rejected["execution_summary"]["grounded_sources"] == []


@pytest.mark.asyncio
async def test_all_four_games_conversation_isolation_and_reminder_mutations(client):
    reg_a = await client.post(
        "/api/v1/auth/register-caregiver",
        json={
            "full_name": "Game Suite Caregiver",
            "email": "suite_cg@example.com",
            "password": "Password123!",
        },
    )
    cg_token = reg_a.json()["access_token"]

    reg_b = await client.post(
        "/api/v1/auth/register-caregiver",
        json={
            "full_name": "Other Caregiver",
            "email": "other_cg@example.com",
            "password": "Password123!",
        },
    )
    other_cg_token = reg_b.json()["access_token"]

    patient = (
        await client.post(
            "/api/v1/patients",
            headers={"Authorization": f"Bearer {cg_token}"},
            json={
                "full_name": "Suite Patient",
                "patient_code": "SUT101",
                "pin": "4321",
                "age": 72,
            },
        )
    ).json()
    p_token = (
        await client.post(
            "/api/v1/auth/login-patient",
            json={"patient_code": "SUT101", "pin": "4321"},
        )
    ).json()["access_token"]

    # Test all 4 cognitive games + clamping + double completion guard
    for game_type in [
        "memory_match",
        "picture_recall",
        "number_sequence",
        "word_association",
    ]:
        started = await client.post(
            "/api/v1/games/sessions",
            headers={"Authorization": f"Bearer {p_token}"},
            json={"game_type": game_type, "difficulty": "medium"},
        )
        assert started.status_code == 201
        sid = started.json()["id"]

        done = await client.post(
            f"/api/v1/games/sessions/{sid}/complete",
            headers={"Authorization": f"Bearer {p_token}"},
            json={
                "completed": True,
                "interrupted": False,
                "attempts": 5,
                "correct_matches": 10,  # exceeds total_items=4 -> clamped cleanly
                "total_items": 4,
                "duration_seconds": 35,
            },
        )
        assert done.status_code == 200
        assert done.json()["correct_matches"] == 4

        dup_done = await client.post(
            f"/api/v1/games/sessions/{sid}/complete",
            headers={"Authorization": f"Bearer {p_token}"},
            json={
                "completed": True,
                "interrupted": False,
                "attempts": 5,
                "correct_matches": 4,
                "total_items": 4,
                "duration_seconds": 35,
            },
        )
        assert dup_done.status_code == 409

    # Extended AI reminder mutation phrases refused cleanly
    for phrase in [
        "Set a reminder for evening walk at 6pm",
        "Snooze my morning tea reminder by an hour",
        "Turn off my daily reminder",
    ]:
        resp = await client.post(
            "/api/v1/agents/chat",
            headers={"Authorization": f"Bearer {p_token}"},
            json={"message": phrase},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["execution_summary"]["selected_agent"] == "reminder_agent"
        assert "not permitted" in data["reply"].lower()

    # Invalid/foreign conversation_id rejected safely (404)
    bad_conv = await client.post(
        "/api/v1/agents/chat",
        headers={"Authorization": f"Bearer {p_token}"},
        json={
            "message": "Hello",
            "conversation_id": str(ObjectId()),
        },
    )
    assert bad_conv.status_code == 404

    # Reminder CRUD + cross-caregiver isolation + patient PATCH 403
    rem = await client.post(
        "/api/v1/reminders",
        headers={"Authorization": f"Bearer {cg_token}"},
        json={
            "patient_id": patient["id"],
            "title": "Evening Garden Walk",
            "category": "daily_routine",
            "scheduled_for": "2026-12-05T17:00",
            "recurrence": "daily",
        },
    )
    assert rem.status_code == 201
    rem_id = rem.json()["id"]

    # Patient cannot PATCH reminder
    p_patch = await client.patch(
        f"/api/v1/reminders/{rem_id}",
        headers={"Authorization": f"Bearer {p_token}"},
        json={"title": "Hacked Title"},
    )
    assert p_patch.status_code == 403

    # Unrelated caregiver cannot PATCH or DELETE another caregiver's reminder
    other_patch = await client.patch(
        f"/api/v1/reminders/{rem_id}",
        headers={"Authorization": f"Bearer {other_cg_token}"},
        json={"title": "Steal"},
    )
    assert other_patch.status_code == 403

    # Owning caregiver updates & deletes cleanly
    cg_patch = await client.patch(
        f"/api/v1/reminders/{rem_id}",
        headers={"Authorization": f"Bearer {cg_token}"},
        json={"title": "Updated Walk", "is_active": False},
    )
    assert cg_patch.status_code == 200
    assert cg_patch.json()["title"] == "Updated Walk"
    assert cg_patch.json()["is_active"] is False

    cg_del = await client.delete(
        f"/api/v1/reminders/{rem_id}",
        headers={"Authorization": f"Bearer {cg_token}"},
    )
    assert cg_del.status_code == 204
