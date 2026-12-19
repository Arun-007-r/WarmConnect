"""Lightweight password hashing and token utilities for local development mode.

In production (Phase 8), Amazon Cognito handles password storage, verification,
and JWT issuance. This module only supports local development and unit testing.
"""

import base64
import hashlib
import hmac
import json
import os
import secrets
import time
from typing import Any, Optional

_DEV_SECRET = os.getenv("LOCAL_AUTH_SECRET", "warmconnect-local-dev-secret-change-me")
_TOKEN_TTL_SECONDS = 60 * 60 * 24  # 24 hours


def hash_password(password: str, salt: Optional[str] = None) -> str:
    """Hash a password with PBKDF2-HMAC-SHA256 and a random salt."""
    if salt is None:
        salt = secrets.token_hex(16)
    derived = hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), salt.encode("utf-8"), 100_000
    )
    return f"{salt}${derived.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    """Verify a plaintext password against a stored salt$hash value."""
    try:
        salt, expected_hex = stored_hash.split("$", 1)
    except ValueError:
        return False
    candidate = hash_password(password, salt)
    return hmac.compare_digest(candidate, f"{salt}${expected_hex}")


def create_token(payload: dict[str, Any]) -> str:
    """Create a simple HMAC-signed bearer token for local development."""
    data = {**payload, "exp": int(time.time()) + _TOKEN_TTL_SECONDS}
    encoded = base64.urlsafe_b64encode(json.dumps(data).encode("utf-8")).decode("utf-8")
    sig = hmac.new(
        _DEV_SECRET.encode("utf-8"), encoded.encode("utf-8"), hashlib.sha256
    ).hexdigest()
    return f"{encoded}.{sig}"


def verify_token(token: str) -> Optional[dict[str, Any]]:
    """Verify signature and expiration of a local development token."""
    try:
        encoded, sig = token.split(".", 1)
    except ValueError:
        return None

    expected_sig = hmac.new(
        _DEV_SECRET.encode("utf-8"), encoded.encode("utf-8"), hashlib.sha256
    ).hexdigest()
    if not hmac.compare_digest(sig, expected_sig):
        return None

    try:
        data = json.loads(base64.urlsafe_b64decode(encoded.encode("utf-8")).decode("utf-8"))
    except (ValueError, json.JSONDecodeError):
        return None

    if data.get("exp", 0) < int(time.time()):
        return None
    return data
