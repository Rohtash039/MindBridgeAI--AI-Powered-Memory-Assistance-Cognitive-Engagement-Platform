"""AES-256-GCM field-level encryption for sensitive patient and memory metadata."""

import base64
import hashlib
import os

from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

from app.core.exceptions import AppError


class FieldEncryptor:
    """Encrypts and decrypts sensitive string fields using AES-256-GCM."""

    def __init__(self, key_material: str) -> None:
        self._key = self._derive_32_byte_key(key_material)
        self._aesgcm = AESGCM(self._key)

    @staticmethod
    def _derive_32_byte_key(key_material: str) -> bytes:
        raw = key_material.strip()
        # Accept 64-char hex or base64-encoded 32-byte key directly, else SHA-256 derive.
        if len(raw) == 64:
            try:
                return bytes.fromhex(raw)
            except ValueError:
                pass
        try:
            decoded = base64.urlsafe_b64decode(raw + "=" * (-len(raw) % 4))
            if len(decoded) == 32:
                return decoded
        except Exception:
            pass
        return hashlib.sha256(raw.encode("utf-8")).digest()

    def encrypt(self, plaintext: str | None) -> str | None:
        if plaintext is None or plaintext == "":
            return plaintext
        nonce = os.urandom(12)
        ciphertext = self._aesgcm.encrypt(nonce, plaintext.encode("utf-8"), None)
        return base64.urlsafe_b64encode(nonce + ciphertext).decode("ascii")

    def decrypt(self, token: str | None) -> str | None:
        if token is None or token == "":
            return token
        try:
            raw = base64.urlsafe_b64decode(token.encode("ascii"))
            if len(raw) < 13:
                raise ValueError("Encrypted payload too short.")
            nonce, ciphertext = raw[:12], raw[12:]
            plaintext = self._aesgcm.decrypt(nonce, ciphertext, None)
            return plaintext.decode("utf-8")
        except (InvalidTag, ValueError, UnicodeDecodeError) as exc:
            raise AppError(
                "Encrypted field could not be decrypted safely.",
                status_code=500,
                code="DECRYPTION_FAILED",
            ) from exc
