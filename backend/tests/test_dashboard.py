"""Unit tests verifying live dashboard stats update across the full workflow."""

import json

from src.handlers.dashboard import dashboard_stats_handler
from src.handlers.deliveries import (
    assign_delivery_handler,
    update_delivery_status_handler,
)
from src.handlers.donations import create_donation_handler
from src.handlers.matches import confirm_match_handler
from src.handlers.requests import create_request_handler
from src.storage import (
    reset_local_donations,
    reset_local_matches,
    reset_local_requests,
)


def _get_stats(role="", user_id=""):
    res = dashboard_stats_handler(
        {"queryStringParameters": {"role": role, "userId": user_id}}
    )
    assert res["statusCode"] == 200
    return json.loads(res["body"])


def test_dashboard_stats_update_across_lifecycle():
    reset_local_donations()
    reset_local_requests()
    reset_local_matches()

    # Initial state: all zeros
    initial = _get_stats()
    assert initial["overall"] == {
        "totalDonations": 0,
        "totalRequests": 0,
        "availableDonations": 0,
        "matchedDonations": 0,
        "pendingDeliveries": 0,
        "completedDeliveries": 0,
    }

    # 1. Donor adds 10 blankets
    d_res = create_donation_handler(
        {
            "body": json.dumps(
                {
                    "donorId": "d1",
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
    donation_id = json.loads(d_res["body"])["donation"]["donationId"]
    donor_stats = _get_stats(role="donor", user_id="d1")
    assert donor_stats["overall"]["totalDonations"] == 1
    assert donor_stats["overall"]["availableDonations"] == 1
    assert donor_stats["roleStats"]["availableQuantity"] == 10
    assert donor_stats["roleStats"]["allocatedQuantity"] == 0

    # 2. NGO requests 10 blankets
    r_res = create_request_handler(
        {
            "body": json.dumps(
                {
                    "requesterId": "ngo1",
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
    request_id = json.loads(r_res["body"])["request"]["requestId"]
    ngo_stats = _get_stats(role="ngo", user_id="ngo1")
    assert ngo_stats["overall"]["totalRequests"] == 1
    assert ngo_stats["roleStats"]["remainingQuantity"] == 10

    # 3. Confirm match (10 blankets)
    m_res = confirm_match_handler(
        {
            "body": json.dumps(
                {
                    "donationId": donation_id,
                    "requestId": request_id,
                    "allocatedQuantity": 10,
                }
            )
        }
    )
    match_id = json.loads(m_res["body"])["match"]["matchId"]
    after_match = _get_stats(role="donor", user_id="d1")
    assert after_match["overall"]["availableDonations"] == 0
    assert after_match["overall"]["matchedDonations"] == 1
    assert after_match["overall"]["pendingDeliveries"] == 1
    assert after_match["roleStats"]["allocatedQuantity"] == 10

    # 4. Volunteer accepts and completes delivery
    assign_delivery_handler(
        {
            "body": json.dumps(
                {
                    "matchId": match_id,
                    "volunteerId": "v1",
                    "volunteerName": "Ravi",
                    "action": "accept",
                }
            )
        }
    )
    vol_assigned = _get_stats(role="volunteer", user_id="v1")
    assert vol_assigned["roleStats"]["assignedDeliveries"] == 1
    assert vol_assigned["roleStats"]["pendingPickups"] == 1
    assert vol_assigned["roleStats"]["completedDeliveries"] == 0

    for st in ("Pickup Scheduled", "Picked Up", "Delivered"):
        update_delivery_status_handler(
            {"body": json.dumps({"matchId": match_id, "volunteerId": "v1", "status": st})}
        )

    final_vol = _get_stats(role="volunteer", user_id="v1")
    assert final_vol["overall"]["pendingDeliveries"] == 0
    assert final_vol["overall"]["completedDeliveries"] == 1
    assert final_vol["roleStats"]["assignedDeliveries"] == 0
    assert final_vol["roleStats"]["completedDeliveries"] == 1

    final_ngo = _get_stats(role="ngo", user_id="ngo1")
    assert final_ngo["roleStats"]["fulfilledQuantity"] == 10
    assert final_ngo["roleStats"]["remainingQuantity"] == 0
