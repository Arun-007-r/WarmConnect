"""Unit tests for Phase 6 volunteer collection and delivery management."""

import json

from src.handlers.deliveries import (
    assign_delivery_handler,
    list_deliveries_handler,
    update_delivery_status_handler,
)
from src.handlers.donations import create_donation_handler
from src.handlers.matches import confirm_match_handler
from src.handlers.requests import create_request_handler
from src.storage import (
    get_donation,
    reset_local_donations,
    reset_local_matches,
    reset_local_requests,
)


def _setup_confirmed_match():
    reset_local_donations()
    reset_local_requests()
    reset_local_matches()

    d_res = create_donation_handler(
        {
            "body": json.dumps(
                {
                    "donorId": "donor-1",
                    "donorName": "Anita",
                    "donorPhone": "9111111111",
                    "category": "Blanket",
                    "quantity": 10,
                    "condition": "Good",
                    "pickupLocation": "New Delhi",
                }
            )
        }
    )
    donation = json.loads(d_res["body"])["donation"]

    r_res = create_request_handler(
        {
            "body": json.dumps(
                {
                    "requesterId": "ngo-1",
                    "requesterName": "Hope Shelter",
                    "requesterPhone": "9222222222",
                    "category": "Blanket",
                    "quantity": 10,
                    "location": "New Delhi",
                    "urgency": "High",
                }
            )
        }
    )
    req = json.loads(r_res["body"])["request"]

    m_res = confirm_match_handler(
        {
            "body": json.dumps(
                {
                    "donationId": donation["donationId"],
                    "requestId": req["requestId"],
                    "allocatedQuantity": 10,
                }
            )
        }
    )
    match = json.loads(m_res["body"])["match"]
    return donation, req, match


def test_privacy_hides_contact_details_until_assigned():
    _, _, match = _setup_confirmed_match()

    res = list_deliveries_handler({"queryStringParameters": {"volunteerId": "vol-1"}})
    assert res["statusCode"] == 200
    body = json.loads(res["body"])
    assert len(body["available"]) == 1
    assert "donorPhone" not in body["available"][0]
    assert "requesterPhone" not in body["available"][0]


def test_reject_assignment_hides_for_that_volunteer_only():
    _, _, match = _setup_confirmed_match()

    rej = assign_delivery_handler(
        {
            "body": json.dumps(
                {
                    "matchId": match["matchId"],
                    "volunteerId": "vol-1",
                    "volunteerName": "Ravi",
                    "action": "reject",
                }
            )
        }
    )
    assert rej["statusCode"] == 200

    vol1_list = json.loads(
        list_deliveries_handler({"queryStringParameters": {"volunteerId": "vol-1"}})["body"]
    )
    vol2_list = json.loads(
        list_deliveries_handler({"queryStringParameters": {"volunteerId": "vol-2"}})["body"]
    )
    assert len(vol1_list["available"]) == 0
    assert len(vol2_list["available"]) == 1


def test_accept_pickup_deliver_and_unauthorized_update():
    donation, _, match = _setup_confirmed_match()

    # Accept by vol-1
    acc = assign_delivery_handler(
        {
            "body": json.dumps(
                {
                    "matchId": match["matchId"],
                    "volunteerId": "vol-1",
                    "volunteerName": "Ravi",
                    "action": "accept",
                }
            )
        }
    )
    assert acc["statusCode"] == 200
    delivery = json.loads(acc["body"])["delivery"]
    assert delivery["deliveryStatus"] == "Assigned"
    assert delivery["donorPhone"] == "9111111111"
    assert delivery["requesterPhone"] == "9222222222"

    # Unauthorized update by vol-2
    unauth = update_delivery_status_handler(
        {
            "body": json.dumps(
                {
                    "matchId": match["matchId"],
                    "volunteerId": "vol-2",
                    "status": "Pickup Scheduled",
                }
            )
        }
    )
    assert unauth["statusCode"] == 403

    # Invalid skip directly from Assigned -> Delivered
    skip = update_delivery_status_handler(
        {
            "body": json.dumps(
                {
                    "matchId": match["matchId"],
                    "volunteerId": "vol-1",
                    "status": "Delivered",
                }
            )
        }
    )
    assert skip["statusCode"] == 409

    # Valid sequential workflow
    for status in ("Pickup Scheduled", "Picked Up", "Delivered"):
        upd = update_delivery_status_handler(
            {
                "body": json.dumps(
                    {
                        "matchId": match["matchId"],
                        "volunteerId": "vol-1",
                        "status": status,
                    }
                )
            }
        )
        assert upd["statusCode"] == 200
        assert get_donation(donation["donationId"])["status"] == status

    # Completed delivery history
    hist = json.loads(
        list_deliveries_handler({"queryStringParameters": {"volunteerId": "vol-1"}})["body"]
    )
    assert len(hist["assigned"]) == 0
    assert len(hist["completed"]) == 1
