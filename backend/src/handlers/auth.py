"""Authentication Lambda handlers (registration, login, current user profile)."""

import json
import re
import uuid
from datetime import datetime, timezone
from typing import Any

from ..auth_utils import create_token, hash_password, verify_password, verify_token
from ..response import build_response

VALID_ROLES = {"donor", "ngo", "volunteer"}
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")

# In-memory store for local unit tests / Phase 2 handler prototype.
# DynamoDB persistence is integrated in Phases 3-8.
_LOCAL_USERS: dict[str, dict[str, Any]] = {}


def reset_local_users() -> None:
    """Clear local in-memory users (used by unit tests)."""
    _LOCAL_USERS.clear()


def _public_user(user: dict[str, Any]) -> dict[str, Any]:
    """Strip sensitive fields before returning user data to clients."""
    return {
        "userId": user["userId"],
        "name": user["name"],
        "email": user["email"],
        "phone": user["phone"],
        "location": user["location"],
        "role": user["role"],
        "createdAt": user["createdAt"],
    }


def _parse_body(event: dict[str, Any]) -> dict[str, Any]:
    raw = event.get("body")
    if isinstance(raw, dict):
        return raw
    if not raw:
        return {}
    return json.loads(raw)


def register_handler(event: dict[str, Any], context=None) -> dict[str, Any]:
    """Register a new donor, NGO/recipient, or volunteer account."""
    try:
        data = _parse_body(event)
    except json.JSONDecodeError:
        return build_response(400, {"error": "Invalid JSON body."})

    name = str(data.get("name", "")).strip()
    email = str(data.get("email", "")).strip().lower()
    password = str(data.get("password", ""))
    phone = str(data.get("phone", "")).strip()
    location = str(data.get("location", "")).strip()
    role = str(data.get("role", "")).strip().lower()

    if not all([name, email, password, phone, location, role]):
        return build_response(400, {"error": "All fields are required."})
    if not EMAIL_RE.match(email):
        return build_response(400, {"error": "Please provide a valid email address."})
    if len(password) < 6:
        return build_response(400, {"error": "Password must be at least 6 characters."})
    if role not in VALID_ROLES:
        return build_response(400, {"error": "Role must be donor, ngo, or volunteer."})
    if email in _LOCAL_USERS:
        return build_response(409, {"error": "An account with this email already exists."})

    user = {
        "userId": str(uuid.uuid4()),
        "name": name,
        "email": email,
        "passwordHash": hash_password(password),
        "phone": phone,
        "location": location,
        "role": role,
        "createdAt": datetime.now(timezone.utc).isoformat(),
    }
    _LOCAL_USERS[email] = user

    public = _public_user(user)
    token = create_token({"userId": public["userId"], "email": email, "role": role})
    return build_response(201, {"user": public, "token": token})


def login_handler(event: dict[str, Any], context=None) -> dict[str, Any]:
    """Authenticate an existing user with email and password."""
    try:
        data = _parse_body(event)
    except json.JSONDecodeError:
        return build_response(400, {"error": "Invalid JSON body."})

    email = str(data.get("email", "")).strip().lower()
    password = str(data.get("password", ""))

    if not email or not password:
        return build_response(400, {"error": "Email and password are required."})

    user = _LOCAL_USERS.get(email)
    if not user or not verify_password(password, user["passwordHash"]):
        return build_response(401, {"error": "Invalid email or password."})

    public = _public_user(user)
    token = create_token(
        {"userId": public["userId"], "email": public["email"], "role": public["role"]}
    )
    return build_response(200, {"user": public, "token": token})


def me_handler(event: dict[str, Any], context=None) -> dict[str, Any]:
    """Return the authenticated user's profile from a Bearer token."""
    headers = {k.lower(): v for k, v in (event.get("headers") or {}).items()}
    auth_header = headers.get("authorization", "")
    if not auth_header.startswith("Bearer "):
        return build_response(401, {"error": "Authorization token required."})

    token = auth_header.split(" ", 1)[1].strip()
    claims = verify_token(token)
    if not claims:
        return build_response(401, {"error": "Invalid or expired token."})

    user = _LOCAL_USERS.get(claims.get("email", ""))
    if not user:
        return build_response(404, {"error": "User not found."})

    return build_response(200, {"user": _public_user(user)})
