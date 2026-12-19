"""Smoke test for Phase 1 backend foundation."""

import json
from src.handlers import health_handler


def test_health_handler():
    response = health_handler()
    assert response["statusCode"] == 200
    body = json.loads(response["body"])
    assert body["status"] == "ok"
    assert body["service"] == "warmconnect-backend"
