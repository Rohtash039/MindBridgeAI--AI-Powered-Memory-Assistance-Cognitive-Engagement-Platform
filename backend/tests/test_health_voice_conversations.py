"""Tests for health status honesty, voice/NER language roadmap, and conversation persistence."""

import pytest


@pytest.mark.asyncio
async def test_health_and_voice_status_honesty(client):
    health = await client.get("/health")
    assert health.status_code == 200
    h = health.json()
    assert h["status"] == "ok"
    assert h["database_mode"] == "local_dev_in_memory"
    assert h["vector_store"]["atlas_vector_search_active"] is False
    assert h["llm_provider"]["status"] == "provider-not-configured"

    voice = await client.get("/api/v1/voice/status")
    assert voice.status_code == 200
    v = voice.json()
    impl_codes = {lang["code"] for lang in v["implemented_languages"]}
    assert impl_codes == {"en", "hi", "bn"}
    ner_codes = {lang["code"] for lang in v["upcoming_ner_languages"]}
    assert {"as", "mni", "brx", "kha", "grt", "lus"}.issubset(ner_codes)
    assert all(
        lang["status"] == "partial_support" for lang in v["upcoming_ner_languages"]
    )


@pytest.mark.asyncio
async def test_memory_edit_refreshes_rag_and_conversation_persists(client):
    reg = await client.post(
        "/api/v1/auth/register-caregiver",
        json={
            "full_name": "Persist Caregiver",
            "email": "persist_cg@example.com",
            "password": "Password123!",
        },
    )
    cg_token = reg.json()["access_token"]
    patient = (
        await client.post(
            "/api/v1/patients",
            headers={"Authorization": f"Bearer {cg_token}"},
            json={
                "full_name": "Persist Elder",
                "patient_code": "PST101",
                "pin": "4567",
                "age": 74,
            },
        )
    ).json()

    mem = (
        await client.post(
            "/api/v1/memories",
            headers={"Authorization": f"Bearer {cg_token}"},
            json={
                "patient_id": patient["id"],
                "title": "Favourite Hobby: Pottery",
                "description": "Loved shaping clay pots on weekends.",
                "category": "hobby",
            },
        )
    ).json()
    await client.post(
        f"/api/v1/memories/{mem['id']}/review",
        headers={"Authorization": f"Bearer {cg_token}"},
        json={"decision": "approved"},
    )

    # Edit approved memory -> embedding refreshed
    edited = (
        await client.patch(
            f"/api/v1/memories/{mem['id']}",
            headers={"Authorization": f"Bearer {cg_token}"},
            json={
                "title": "Favourite Hobby: Watercolor Painting",
                "description": "Loved painting Brahmaputra river landscapes.",
            },
        )
    ).json()
    assert edited["embedding_indexed"] is True

    p_token = (
        await client.post(
            "/api/v1/auth/login-patient",
            json={"patient_code": "PST101", "pin": "4567"},
        )
    ).json()["access_token"]

    turn1 = (
        await client.post(
            "/api/v1/agents/chat",
            headers={"Authorization": f"Bearer {p_token}"},
            json={"message": "What was my favourite hobby?"},
        )
    ).json()
    assert "watercolor" in turn1["reply"].lower()
    conv_id = turn1["conversation_id"]

    # Second turn in same conversation
    turn2 = (
        await client.post(
            "/api/v1/agents/chat",
            headers={"Authorization": f"Bearer {p_token}"},
            json={
                "conversation_id": conv_id,
                "message": "I am feeling happy today.",
            },
        )
    ).json()
    assert turn2["conversation_id"] == conv_id

    convs = (
        await client.get(
            "/api/v1/conversations",
            headers={"Authorization": f"Bearer {p_token}"},
        )
    ).json()
    assert len(convs) == 1
    assert len(convs[0]["messages"]) == 4

    # Delete memory -> excluded from RAG retrieval
    del_res = await client.delete(
        f"/api/v1/memories/{mem['id']}",
        headers={"Authorization": f"Bearer {cg_token}"},
    )
    assert del_res.status_code == 204
    after_del = (
        await client.post(
            "/api/v1/agents/chat",
            headers={"Authorization": f"Bearer {p_token}"},
            json={"message": "What was my favourite hobby?"},
        )
    ).json()
    assert after_del["execution_summary"]["grounded_sources"] == []
