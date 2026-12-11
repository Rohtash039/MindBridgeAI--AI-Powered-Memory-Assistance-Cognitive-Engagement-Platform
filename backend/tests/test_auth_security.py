"""Tests for Argon2id hashing, AES-256-GCM encryption, JWT auth, PIN lockout, and authorization."""

import pytest

from app.security.encryption import FieldEncryptor
from app.security.hashing import hash_secret, verify_secret


def test_argon2id_password_and_pin_hashing():
    pw_hash = hash_secret("StrongPass123!")
    assert pw_hash.startswith("$argon2id$")
    assert verify_secret("StrongPass123!", pw_hash) is True
    assert verify_secret("WrongPass", pw_hash) is False

    pin_hash = hash_secret("4321")
    assert pin_hash.startswith("$argon2id$")
    assert verify_secret("4321", pin_hash) is True
    assert verify_secret("0000", pin_hash) is False


def test_aes_256_gcm_field_encryption_roundtrip():
    encryptor = FieldEncryptor("unit-test-encryption-secret-32b!")
    cipher = encryptor.encrypt("+91-99999-11111")
    assert cipher is not None
    assert cipher != "+91-99999-11111"
    assert encryptor.decrypt(cipher) == "+91-99999-11111"


@pytest.mark.asyncio
async def test_auth_flow_pin_lockout_and_caregiver_isolation(client):
    # Register Caregiver A
    reg_a = await client.post(
        "/api/v1/auth/register-caregiver",
        json={
            "full_name": "Caregiver A",
            "email": "caregiver_a@example.com",
            "password": "PasswordA123!",
        },
    )
    assert reg_a.status_code == 201
    token_a = reg_a.json()["access_token"]

    # Register Caregiver B
    reg_b = await client.post(
        "/api/v1/auth/register-caregiver",
        json={
            "full_name": "Caregiver B",
            "email": "caregiver_b@example.com",
            "password": "PasswordB123!",
        },
    )
    assert reg_b.status_code == 201
    token_b = reg_b.json()["access_token"]

    # Caregiver A creates Patient 1
    p1_res = await client.post(
        "/api/v1/patients",
        headers={"Authorization": f"Bearer {token_a}"},
        json={
            "full_name": "Elder One",
            "patient_code": "NER901",
            "pin": "5678",
            "age": 72,
            "preferred_language": "en",
            "emergency_contact_phone": "+91-98765-43210",
        },
    )
    assert p1_res.status_code == 201
    patient_id = p1_res.json()["id"]

    # Caregiver B cannot access Caregiver A's patient
    unauth = await client.get(
        f"/api/v1/patients/{patient_id}",
        headers={"Authorization": f"Bearer {token_b}"},
    )
    assert unauth.status_code == 403

    # Patient PIN brute-force lockout (max_attempts = 3 in test config)
    for _ in range(2):
        bad = await client.post(
            "/api/v1/auth/login-patient",
            json={"patient_code": "NER901", "pin": "0000"},
        )
        assert bad.status_code == 401
    locked = await client.post(
        "/api/v1/auth/login-patient",
        json={"patient_code": "NER901", "pin": "0000"},
    )
    assert locked.status_code == 429

    # Create Patient 2 and verify valid PIN login + patient isolation
    p2_res = await client.post(
        "/api/v1/patients",
        headers={"Authorization": f"Bearer {token_a}"},
        json={
            "full_name": "Elder Two",
            "patient_code": "NER902",
            "pin": "2468",
            "age": 75,
        },
    )
    assert p2_res.status_code == 201
    p2_id = p2_res.json()["id"]

    p2_login = await client.post(
        "/api/v1/auth/login-patient",
        json={"patient_code": "NER902", "pin": "2468"},
    )
    assert p2_login.status_code == 200
    p2_token = p2_login.json()["access_token"]

    # Patient 2 cannot read Patient 1
    cross = await client.get(
        f"/api/v1/patients/{patient_id}",
        headers={"Authorization": f"Bearer {p2_token}"},
    )
    assert cross.status_code == 403

    # Patient cannot create another patient
    forbidden_create = await client.post(
        "/api/v1/patients",
        headers={"Authorization": f"Bearer {p2_token}"},
        json={
            "full_name": "Illegal",
            "patient_code": "NER999",
            "pin": "1111",
            "age": 70,
        },
    )
    assert forbidden_create.status_code == 403
    assert p2_id != patient_id

    # Patient self-registration MUST NOT exist
    no_patient_reg = await client.post(
        "/api/v1/auth/register-patient",
        json={"patient_code": "HACK1", "pin": "1234"},
    )
    assert no_patient_reg.status_code == 404

    # Patient cannot access caregiver-only endpoints
    cg_only_overview = await client.get(
        "/api/v1/caregivers/dashboard-overview",
        headers={"Authorization": f"Bearer {p2_token}"},
    )
    assert cg_only_overview.status_code == 403


@pytest.mark.asyncio
async def test_cors_preflight_for_localhost_and_127_0_0_1(client):
    for origin in ["http://localhost:5173", "http://127.0.0.1:5173"]:
        preflight = await client.options(
            "/api/v1/auth/login-patient",
            headers={
                "Origin": origin,
                "Access-Control-Request-Method": "POST",
                "Access-Control-Request-Headers": "content-type,authorization",
            },
        )
        assert preflight.status_code == 200
        assert preflight.headers.get("access-control-allow-origin") == origin
        assert "POST" in preflight.headers.get("access-control-allow-methods", "")


@pytest.mark.asyncio
async def test_seeded_demo_credentials_and_idempotency(client):
    from app.core.config import Settings
    from app.database.seed import seed_synthetic_demo_data

    app = client._transport.app
    db = app.state.db_manager.db
    vector_store = app.state.vector_store
    settings = Settings(ENVIRONMENT="test", MONGODB_URI="", LLM_PROVIDER="mock")

    await seed_synthetic_demo_data(db, settings, vector_store)
    # Calling seed again must not create duplicates
    await seed_synthetic_demo_data(db, settings, vector_store)

    p_login = await client.post(
        "/api/v1/auth/login-patient",
        json={"patient_code": "NER101", "pin": "1234"},
    )
    assert p_login.status_code == 200
    assert p_login.json()["user"]["full_name"] == "Demo Patient"
    assert p_login.json()["user"]["is_synthetic_demo"] is True

    cg_login = await client.post(
        "/api/v1/auth/login-caregiver",
        json={
            "email": "caregiver@dementiacare.demo",
            "password": "CaregiverDemo123!",
        },
    )
    assert cg_login.status_code == 200
    assert cg_login.json()["user"]["role"] == "caregiver"
