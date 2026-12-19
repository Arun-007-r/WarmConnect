"""Unit tests for Phase 2 authentication handlers."""

import json
from src.handlers.auth import (
    login_handler,
    me_handler,
    register_handler,
    reset_local_users,
)


def _sample_user(role="donor", email="anita@example.com"):
    return {
        "name": "Anita Sharma",
        "email": email,
        "password": "password123",
        "phone": "+91 9876543210",
        "location": "New Delhi",
        "role": role,
    }


def test_register_and_login_success():
    reset_local_users()
    reg_res = register_handler({"body": json.dumps(_sample_user())})
    assert reg_res["statusCode"] == 201
    reg_body = json.loads(reg_res["body"])
    assert reg_body["user"]["role"] == "donor"
    assert "passwordHash" not in reg_body["user"]
    assert reg_body["token"]

    login_res = login_handler(
        {"body": json.dumps({"email": "anita@example.com", "password": "password123"})}
    )
    assert login_res["statusCode"] == 200
    login_body = json.loads(login_res["body"])
    assert login_body["user"]["email"] == "anita@example.com"


def test_reject_duplicate_email():
    reset_local_users()
    first = register_handler({"body": json.dumps(_sample_user())})
    assert first["statusCode"] == 201
    second = register_handler({"body": json.dumps(_sample_user())})
    assert second["statusCode"] == 409


def test_reject_invalid_login():
    reset_local_users()
    register_handler({"body": json.dumps(_sample_user())})

    wrong_pw = login_handler(
        {"body": json.dumps({"email": "anita@example.com", "password": "wrong"})}
    )
    assert wrong_pw["statusCode"] == 401

    unknown_user = login_handler(
        {"body": json.dumps({"email": "nobody@example.com", "password": "password123"})}
    )
    assert unknown_user["statusCode"] == 401


def test_reject_invalid_role_and_short_password():
    reset_local_users()
    bad_role = register_handler({"body": json.dumps(_sample_user(role="admin"))})
    assert bad_role["statusCode"] == 400

    short_pw = _sample_user(email="short@example.com")
    short_pw["password"] = "123"
    res = register_handler({"body": json.dumps(short_pw)})
    assert res["statusCode"] == 400


def test_me_handler_requires_valid_token():
    reset_local_users()
    reg_res = register_handler({"body": json.dumps(_sample_user(role="volunteer"))})
    token = json.loads(reg_res["body"])["token"]

    unauth = me_handler({"headers": {}})
    assert unauth["statusCode"] == 401

    bad = me_handler({"headers": {"Authorization": "Bearer invalid.token"}})
    assert bad["statusCode"] == 401

    ok = me_handler({"headers": {"Authorization": f"Bearer {token}"}})
    assert ok["statusCode"] == 200
    assert json.loads(ok["body"])["user"]["role"] == "volunteer"
