"""Tests for caregiver memory approval workflow, chunked RAG indexing, and strict isolation."""

import pytest

from app.vectorstore.rag_utils import chunk_memory_text, normalize_memory_text


def test_rag_normalization_and_chunking():
    norm = normalize_memory_text(
        title="  Morning   Tea  ",
        description=" ".join(["Enjoyed"] + ["garden"] * 120),
        category="hobby",
        related_people=["Demo Caregiver"],
        event_date="2020",
    )
    assert "Title: Morning Tea" in norm
    chunks = chunk_memory_text(norm, chunk_size=200, overlap=40)
    assert len(chunks) >= 3
    assert chunks[0].chunk_index == 0


@pytest.mark.asyncio
async def test_memory_approval_rag_isolation_and_irrelevant_query_rejection(client):
    reg = await client.post(
        "/api/v1/auth/register-caregiver",
        json={
            "full_name": "Memory Caregiver",
            "email": "mem_cg@example.com",
            "password": "Password123!",
        },
    )
    cg_token = reg.json()["access_token"]

    p1 = (
        await client.post(
            "/api/v1/patients",
            headers={"Authorization": f"Bearer {cg_token}"},
            json={
                "full_name": "Patient Alpha",
                "patient_code": "MEM101",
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
                "full_name": "Patient Beta",
                "patient_code": "MEM102",
                "pin": "5678",
                "age": 78,
            },
        )
    ).json()

    # 1. Caregiver creates a memory -> saved as pending & NOT verified & NOT indexed
    m_pending = (
        await client.post(
            "/api/v1/memories",
            headers={"Authorization": f"Bearer {cg_token}"},
            json={
                "patient_id": p1["id"],
                "title": "Favourite Hobby: Bamboo Craft",
                "description": "You enjoyed weaving bamboo baskets in Dibrugarh.",
                "category": "hobby",
                "related_people": ["Sample Relative"],
                "language": "en",
            },
        )
    ).json()
    assert m_pending["status"] == "pending"
    assert m_pending["is_verified_by_caregiver"] is False
    assert m_pending["embedding_indexed"] is False
    assert m_pending["indexing_status"] == "not_indexed"

    # 2. Rejected memory exclusion check
    m_rejected = (
        await client.post(
            "/api/v1/memories",
            headers={"Authorization": f"Bearer {cg_token}"},
            json={
                "patient_id": p1["id"],
                "title": "Rejected Hobby Draft",
                "description": "Unverified hobby about skydiving that should be rejected.",
                "category": "hobby",
            },
        )
    ).json()
    rej_resp = await client.post(
        f"/api/v1/memories/{m_rejected['id']}/review",
        headers={"Authorization": f"Bearer {cg_token}"},
        json={"decision": "rejected", "review_note": "Inaccurate"},
    )
    assert rej_resp.json()["status"] == "rejected"
    assert rej_resp.json()["is_verified_by_caregiver"] is False
    assert rej_resp.json()["indexing_status"] == "not_indexed"

    p1_token = (
        await client.post(
            "/api/v1/auth/login-patient",
            json={"patient_code": "MEM101", "pin": "1234"},
        )
    ).json()["access_token"]

    # 3. Before approval, asking about hobby must NOT return pending or rejected memory
    chat_before = (
        await client.post(
            "/api/v1/agents/chat",
            headers={"Authorization": f"Bearer {p1_token}"},
            json={"message": "What was my favourite hobby?"},
        )
    ).json()
    assert chat_before["execution_summary"]["selected_agent"] == "memory_rag_agent"
    assert chat_before["execution_summary"]["grounded_sources"] == []
    assert "don't have verified information" in chat_before["reply"].lower()

    # 4. Caregiver approves bamboo craft memory -> chunked & indexed
    approved = (
        await client.post(
            f"/api/v1/memories/{m_pending['id']}/review",
            headers={"Authorization": f"Bearer {cg_token}"},
            json={"decision": "approved", "review_note": "Verified by caregiver"},
        )
    ).json()
    assert approved["status"] == "approved"
    assert approved["is_verified_by_caregiver"] is True
    assert approved["embedding_indexed"] is True
    assert approved["indexing_status"] == "indexed"
    assert approved["chunk_count"] >= 1

    # 5. Relevant query retrieves grounded memory
    chat_after = (
        await client.post(
            "/api/v1/agents/chat",
            headers={"Authorization": f"Bearer {p1_token}"},
            json={"message": "What was my favourite hobby?"},
        )
    ).json()
    assert chat_after["execution_summary"]["selected_agent"] == "memory_rag_agent"
    assert len(chat_after["execution_summary"]["grounded_sources"]) >= 1
    assert "bamboo" in chat_after["reply"].lower()
    assert "Vector Search" in chat_after["execution_summary"]["pipeline_steps"]

    # 6. Irrelevant query rejection via similarity threshold
    irrelevant = (
        await client.post(
            "/api/v1/agents/chat",
            headers={"Authorization": f"Bearer {p1_token}"},
            json={"message": "Remember my astronaut moon landing rocket launch in 1969?"},
        )
    ).json()
    assert irrelevant["execution_summary"]["selected_agent"] == "memory_rag_agent"
    assert irrelevant["execution_summary"]["grounded_sources"] == []
    assert "don't have verified information" in irrelevant["reply"].lower()

    # 7. Cross-patient isolation check: Patient 2 must NEVER see Patient 1's memory
    p2_token = (
        await client.post(
            "/api/v1/auth/login-patient",
            json={"patient_code": "MEM102", "pin": "5678"},
        )
    ).json()["access_token"]
    p2_chat = (
        await client.post(
            "/api/v1/agents/chat",
            headers={"Authorization": f"Bearer {p2_token}"},
            json={"message": "What was my favourite hobby?"},
        )
    ).json()
    assert p2_chat["execution_summary"]["grounded_sources"] == []
    assert "bamboo" not in p2_chat["reply"].lower()
