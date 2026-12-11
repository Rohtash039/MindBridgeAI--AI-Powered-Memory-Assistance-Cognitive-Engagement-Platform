"""Comprehensive 9-language support tests across auth persistence, prompts, RAG safety, and voice honesty."""

import pytest

from app.graph.prompts import (
    LANGUAGE_TARGETS,
    activity_system_prompt,
    conversation_system_prompt,
    game_system_prompt,
    get_safety_message,
    memory_rag_system_prompt,
    reminder_system_prompt,
)

ALL_9_LANGUAGES = ["en", "hi", "as", "bn", "mni", "brx", "kha", "grt", "lus"]


def test_prompts_and_safety_messages_cover_all_9_languages():
    assert set(LANGUAGE_TARGETS.keys()) == set(ALL_9_LANGUAGES)
    for code in ALL_9_LANGUAGES:
        lang_name, _ = LANGUAGE_TARGETS[code]
        assert lang_name in conversation_system_prompt(code)
        assert lang_name in memory_rag_system_prompt(code)
        assert lang_name in game_system_prompt(code)
        assert lang_name in activity_system_prompt(code)
        assert lang_name in reminder_system_prompt(code)

        for key in (
            "no_verified_memory",
            "reminder_mutation_refused",
            "clinical_blocked",
            "error_recovery",
        ):
            msg = get_safety_message(key, code)
            assert msg and len(msg) > 15
            if code != "en":
                assert msg != get_safety_message(key, "en")


@pytest.mark.asyncio
async def test_language_preference_persistence_across_login_and_multilingual_guardrails(client):
    reg = await client.post(
        "/api/v1/auth/register-caregiver",
        json={
            "full_name": "NER Caregiver",
            "email": "ner_cg@example.com",
            "password": "StrongPassword123!",
            "preferred_language": "as",
        },
    )
    assert reg.status_code == 201
    assert reg.json()["user"]["preferred_language"] == "as"
    cg_token = reg.json()["access_token"]

    # Provision patient accepting regional language preference (Assamese)
    patient = await client.post(
        "/api/v1/patients",
        headers={"Authorization": f"Bearer {cg_token}"},
        json={
            "full_name": "NER Elder",
            "patient_code": "NER990",
            "pin": "1234",
            "age": 75,
            "preferred_language": "as",
            "region": "Assam (NER)",
        },
    )
    assert patient.status_code == 201
    assert patient.json()["preferred_language"] == "as"
    patient_id = patient.json()["id"]

    # Patient login inherits saved preferred_language
    p_login = await client.post(
        "/api/v1/auth/login-patient",
        json={"patient_code": "NER990", "pin": "1234"},
    )
    assert p_login.status_code == 200
    assert p_login.json()["user"]["preferred_language"] == "as"
    p_token = p_login.json()["access_token"]

    # Update preferred_language to Meiteilon ("mni") -> persists across subsequent login!
    upd = await client.patch(
        "/api/v1/auth/me/language",
        headers={"Authorization": f"Bearer {p_token}"},
        json={"preferred_language": "mni"},
    )
    assert upd.status_code == 200
    assert upd.json()["preferred_language"] == "mni"

    p_login2 = await client.post(
        "/api/v1/auth/login-patient",
        json={"patient_code": "NER990", "pin": "1234"},
    )
    assert p_login2.status_code == 200
    assert p_login2.json()["user"]["preferred_language"] == "mni"

    # Unverified pending memory in regional language stays blocked from RAG retrieval
    mem_pend = await client.post(
        "/api/v1/memories",
        headers={"Authorization": f"Bearer {p_token}"},
        json={
            "patient_id": patient_id,
            "title": "অসমীয়া গীত (Pending)",
            "description": "Unapproved Bihu song note.",
            "category": "music",
            "language": "as",
        },
    )
    assert mem_pend.status_code == 201
    assert mem_pend.json()["status"] == "pending"

    # Query across all 7 new regional languages in Memory RAG agent without error + no leak
    for code in ["as", "bn", "mni", "brx", "kha", "grt", "lus"]:
        chat_res = await client.post(
            "/api/v1/agents/chat",
            headers={"Authorization": f"Bearer {p_token}"},
            json={
                "message": "Remember my childhood hobby?",
                "language": code,
            },
        )
        assert chat_res.status_code == 200
        data = chat_res.json()
        assert data["language"] == code
        assert data["execution_summary"]["grounded_sources"] == []
        assert data["reply"] == get_safety_message("no_verified_memory", code)

    # Read-only reminder mutation refusal in regional language
    rem_refusal = await client.post(
        "/api/v1/agents/chat",
        headers={"Authorization": f"Bearer {p_token}"},
        json={
            "message": "Add a reminder to take medicine at 9pm",
            "language": "bn",
        },
    )
    assert rem_refusal.status_code == 200
    assert rem_refusal.json()["reply"] == get_safety_message(
        "reminder_mutation_refused", "bn"
    )


@pytest.mark.asyncio
async def test_voice_status_matrix_and_translation_fallback_honesty(client):
    status_res = await client.get("/api/v1/voice/status")
    assert status_res.status_code == 200
    payload = status_res.json()

    all_langs = payload["implemented_languages"] + payload["upcoming_ner_languages"]
    by_code = {item["code"]: item for item in all_langs}
    assert set(ALL_9_LANGUAGES).issubset(by_code.keys())

    # Without Bhashini / AI4Bharat keys, external languages honestly mark voice=False
    for code in ["as", "mni", "brx", "kha", "grt", "lus"]:
        assert by_code[code]["ui_supported"] is True
        assert by_code[code]["rag_supported"] is True
        assert by_code[code]["voice_stt_supported"] is False
        assert by_code[code]["voice_tts_supported"] is False
        assert by_code[code]["status"] == "partial_support"

    for code in ["en", "hi", "bn"]:
        assert by_code[code]["voice_stt_supported"] is True
        assert by_code[code]["voice_tts_supported"] is True
        assert by_code[code]["status"] == "implemented"

    # Authenticated /voice/translate honestly reports provider-not-configured when keys empty
    reg = await client.post(
        "/api/v1/auth/register-caregiver",
        json={
            "full_name": "Trans Test Caregiver",
            "email": "trans_cg@example.com",
            "password": "StrongPassword123!",
        },
    )
    token = reg.json()["access_token"]
    trans = await client.post(
        "/api/v1/voice/translate",
        headers={"Authorization": f"Bearer {token}"},
        json={"text": "Hello", "source_lang": "en", "target_lang": "as"},
    )
    assert trans.status_code == 200
    tdata = trans.json()
    assert tdata["translated"] is False
    assert tdata["fallback_used"] is True
    assert tdata["status"] == "provider-not-configured"
