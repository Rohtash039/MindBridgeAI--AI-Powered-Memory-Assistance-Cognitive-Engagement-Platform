"""Argon2id hashing utilities for passwords and patient PINs."""

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerifyMismatchError

_password_hasher = PasswordHasher(
    time_cost=2,
    memory_cost=65536,
    parallelism=2,
    hash_len=32,
    salt_len=16,
)


def hash_secret(secret: str) -> str:
    """Hash a password or PIN using Argon2id."""
    return _password_hasher.hash(secret)


def verify_secret(secret: str, hashed: str) -> bool:
    """Verify a plaintext password or PIN against an Argon2id hash."""
    if not secret or not hashed:
        return False
    try:
        return _password_hasher.verify(hashed, secret)
    except (VerifyMismatchError, InvalidHashError):
        return False
