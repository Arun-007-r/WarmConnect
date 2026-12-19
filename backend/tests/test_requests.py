"""Unit tests for Phase 4 winter aid request management handlers."""

import json
from src.handlers.requests import (
    create_request_handler,
    list_requests_handler,
    update_request_handler,
)
from src.storage import get_request, reset_local_requests


def _sample_request(**overrides):
    data = {
        "requesterId": "ngo-1",
        "requesterName": "Hope Shelter",
        "requesterPhone": "+91 9998887776",
        "category": "Blanket",
        "quantity": 15,
        "location": "New Delhi",
        "urgency": "High",
        "notes": "Urgent need for night shelter families.",
    }
    data.update(overrides)
    return data


def test_create_and_verify_request_record():
    reset_local_requests()
    res = create_request_handler({"body": json.dumps(_sample_request())})
    assert res["statusCode"] == 201
    created = json.loads(res["body"])["request"]
    assert created["status"] == "Pending"
    assert created["remainingQuantity"] == 15
    assert created["fulfilledQuantity"] == 0

    stored = get_request(created["requestId"])
    assert stored is not None
    assert stored["category"] == "Blanket"
    assert stored["urgency"] == "High"


def test_validate_request_fields():
    reset_local_requests()
    bad_cat = create_request_handler({"body": json.dumps(_sample_request(category="Boots"))})
    assert bad_cat["statusCode"] == 400

    bad_qty = create_request_handler({"body": json.dumps(_sample_request(quantity=-3))})
    assert bad_qty["statusCode"] == 400

    bad_urg = create_request_handler({"body": json.dumps(_sample_request(urgency="Critical"))})
    assert bad_urg["statusCode"] == 400

    no_loc = create_request_handler({"body": json.dumps(_sample_request(location="  "))})
    assert no_loc["statusCode"] == 400


def test_list_requests_by_requester():
    reset_local_requests()
    create_request_handler({"body": json.dumps(_sample_request(requesterId="ngo-1"))})
    create_request_handler({"body": json.dumps(_sample_request(requesterId="ngo-2"))})

    res = list_requests_handler({"queryStringParameters": {"requesterId": "ngo-1"}})
    assert res["statusCode"] == 200
    items = json.loads(res["body"])["requests"]
    assert len(items) == 1
    assert items[0]["requesterId"] == "ngo-1"


def test_edit_and_cancel_request():
    reset_local_requests()
    create_res = create_request_handler({"body": json.dumps(_sample_request())})
    request_id = json.loads(create_res["body"])["request"]["requestId"]

    forbidden = update_request_handler(
        {
            "pathParameters": {"id": request_id},
            "body": json.dumps({"requesterId": "ngo-2", "quantity": 5}),
        }
    )
    assert forbidden["statusCode"] == 403

    edit_res = update_request_handler(
        {
            "pathParameters": {"id": request_id},
            "body": json.dumps(
                {"requesterId": "ngo-1", "quantity": 20, "urgency": "Medium"}
            ),
        }
    )
    assert edit_res["statusCode"] == 200
    edited = json.loads(edit_res["body"])["request"]
    assert edited["quantity"] == 20
    assert edited["remainingQuantity"] == 20
    assert edited["urgency"] == "Medium"

    cancel_res = update_request_handler(
        {
            "pathParameters": {"id": request_id},
            "body": json.dumps({"requesterId": "ngo-1", "status": "Cancelled"}),
        }
    )
    assert cancel_res["statusCode"] == 200
    cancelled = json.loads(cancel_res["body"])["request"]
    assert cancelled["status"] == "Cancelled"
    assert cancelled["remainingQuantity"] == 0

    blocked = update_request_handler(
        {
            "pathParameters": {"id": request_id},
            "body": json.dumps({"requesterId": "ngo-1", "quantity": 10}),
        }
    )
    assert blocked["statusCode"] == 409
