"""Unit tests for Phase 3 donation management handlers."""

import json
from src.handlers.donations import (
    create_donation_handler,
    list_donations_handler,
    update_donation_handler,
)
from src.storage import get_donation, reset_local_donations


def _sample_donation(**overrides):
    data = {
        "donorId": "donor-1",
        "donorName": "Anita Sharma",
        "donorPhone": "+91 9876543210",
        "category": "Blanket",
        "quantity": 10,
        "condition": "Good",
        "pickupLocation": "New Delhi",
        "description": "Clean wool blankets ready for pickup.",
    }
    data.update(overrides)
    return data


def test_create_and_verify_donation_record():
    reset_local_donations()
    res = create_donation_handler({"body": json.dumps(_sample_donation())})
    assert res["statusCode"] == 201
    created = json.loads(res["body"])["donation"]
    assert created["status"] == "Available"
    assert created["availableQuantity"] == 10
    assert created["allocatedQuantity"] == 0

    stored = get_donation(created["donationId"])
    assert stored is not None
    assert stored["category"] == "Blanket"
    assert stored["pickupLocation"] == "New Delhi"


def test_validate_required_fields():
    reset_local_donations()
    bad_cat = create_donation_handler({"body": json.dumps(_sample_donation(category="Shoes"))})
    assert bad_cat["statusCode"] == 400

    bad_qty = create_donation_handler({"body": json.dumps(_sample_donation(quantity=0))})
    assert bad_qty["statusCode"] == 400

    bad_cond = create_donation_handler({"body": json.dumps(_sample_donation(condition="Broken"))})
    assert bad_cond["statusCode"] == 400

    no_loc = create_donation_handler({"body": json.dumps(_sample_donation(pickupLocation=""))})
    assert no_loc["statusCode"] == 400


def test_list_donations_by_donor():
    reset_local_donations()
    create_donation_handler({"body": json.dumps(_sample_donation(donorId="donor-1"))})
    create_donation_handler({"body": json.dumps(_sample_donation(donorId="donor-2"))})

    res = list_donations_handler({"queryStringParameters": {"donorId": "donor-1"}})
    assert res["statusCode"] == 200
    donations = json.loads(res["body"])["donations"]
    assert len(donations) == 1
    assert donations[0]["donorId"] == "donor-1"


def test_edit_and_cancel_donation():
    reset_local_donations()
    create_res = create_donation_handler({"body": json.dumps(_sample_donation())})
    donation_id = json.loads(create_res["body"])["donation"]["donationId"]

    # Unauthorized edit by different donor
    forbidden = update_donation_handler(
        {
            "pathParameters": {"id": donation_id},
            "body": json.dumps({"donorId": "donor-2", "quantity": 5}),
        }
    )
    assert forbidden["statusCode"] == 403

    # Valid edit by owner
    edit_res = update_donation_handler(
        {
            "pathParameters": {"id": donation_id},
            "body": json.dumps(
                {"donorId": "donor-1", "quantity": 12, "pickupLocation": "Noida"}
            ),
        }
    )
    assert edit_res["statusCode"] == 200
    edited = json.loads(edit_res["body"])["donation"]
    assert edited["quantity"] == 12
    assert edited["availableQuantity"] == 12
    assert edited["pickupLocation"] == "Noida"

    # Cancel donation
    cancel_res = update_donation_handler(
        {
            "pathParameters": {"id": donation_id},
            "body": json.dumps({"donorId": "donor-1", "status": "Cancelled"}),
        }
    )
    assert cancel_res["statusCode"] == 200
    cancelled = json.loads(cancel_res["body"])["donation"]
    assert cancelled["status"] == "Cancelled"
    assert cancelled["availableQuantity"] == 0

    # Cannot edit cancelled donation
    blocked = update_donation_handler(
        {
            "pathParameters": {"id": donation_id},
            "body": json.dumps({"donorId": "donor-1", "quantity": 20}),
        }
    )
    assert blocked["statusCode"] == 409
