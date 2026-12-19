"""Comprehensive unit tests for Phase 5 smart donation matching algorithm."""

import json
from concurrent.futures import ThreadPoolExecutor

from src.handlers.donations import create_donation_handler
from src.handlers.matches import confirm_match_handler, list_matches_handler
from src.handlers.requests import create_request_handler
from src.matching.matcher import compute_match_score, find_matches
from src.storage import (
    get_donation,
    get_request,
    list_donations,
    list_matches,
    list_requests,
    reset_local_donations,
    reset_local_matches,
    reset_local_requests,
)


def _reset_all():
    reset_local_donations()
    reset_local_requests()
    reset_local_matches()


def _add_donation(donor_id="d1", category="Blanket", qty=10, location="New Delhi", condition="Good"):
    res = create_donation_handler(
        {
            "body": json.dumps(
                {
                    "donorId": donor_id,
                    "donorName": f"Donor {donor_id}",
                    "donorPhone": "9000000001",
                    "category": category,
                    "quantity": qty,
                    "condition": condition,
                    "pickupLocation": location,
                }
            )
        }
    )
    return json.loads(res["body"])["donation"]


def _add_request(requester_id="ngo1", category="Blanket", qty=10, location="New Delhi", urgency="High"):
    res = create_request_handler(
        {
            "body": json.dumps(
                {
                    "requesterId": requester_id,
                    "requesterName": f"NGO {requester_id}",
                    "requesterPhone": "8000000001",
                    "category": category,
                    "quantity": qty,
                    "location": location,
                    "urgency": urgency,
                }
            )
        }
    )
    return json.loads(res["body"])["request"]


def test_exact_match_full_score():
    _reset_all()
    d = _add_donation(category="Blanket", qty=10, location="New Delhi")
    r = _add_request(category="Blanket", qty=10, location="New Delhi", urgency="High")

    scored = compute_match_score(d, r)
    assert scored is not None
    assert scored["totalScore"] == 100
    assert scored["breakdown"] == {"category": 40, "location": 30, "quantity": 20, "urgency": 10}
    assert scored["suggestedQuantity"] == 10


def test_category_mismatch_never_matches():
    _reset_all()
    d = _add_donation(category="Sweater", qty=10, location="New Delhi")
    r = _add_request(category="Blanket", qty=10, location="New Delhi", urgency="High")

    assert compute_match_score(d, r) is None
    assert find_matches([d], [r]) == []


def test_location_mismatch_scores_lower_than_same_and_nearby():
    _reset_all()
    d_exact = _add_donation(donor_id="d1", location="New Delhi")
    d_nearby = _add_donation(donor_id="d2", location="Noida")
    d_far = _add_donation(donor_id="d3", location="Jaipur")
    r = _add_request(location="New Delhi")

    s_exact = compute_match_score(d_exact, r)["totalScore"]
    s_nearby = compute_match_score(d_nearby, r)["totalScore"]
    s_far = compute_match_score(d_far, r)["totalScore"]

    assert s_exact > s_nearby > s_far
    assert compute_match_score(d_far, r)["breakdown"]["location"] == 0


def test_partial_matching_and_insufficient_quantity():
    _reset_all()
    d = _add_donation(qty=6)
    r = _add_request(qty=15)

    matches = find_matches([d], [r])
    assert len(matches) == 1
    assert matches[0]["allocatedQuantity"] == 6

    confirm_res = confirm_match_handler(
        {"body": json.dumps({"donationId": d["donationId"], "requestId": r["requestId"], "allocatedQuantity": 6})}
    )
    assert confirm_res["statusCode"] == 201
    assert get_donation(d["donationId"])["status"] == "Fully Allocated"
    assert get_donation(d["donationId"])["availableQuantity"] == 0
    assert get_request(r["requestId"])["status"] == "Partially Fulfilled"
    assert get_request(r["requestId"])["remainingQuantity"] == 9


def test_multiple_donors_for_one_request():
    """Example from spec: Donor A (10) + Donor B (5) -> NGO requests 15 blankets."""
    _reset_all()
    d_a = _add_donation(donor_id="A", qty=10, location="New Delhi")
    d_b = _add_donation(donor_id="B", qty=5, location="New Delhi")
    r = _add_request(qty=15, location="New Delhi", urgency="High")

    suggestions = find_matches(list_donations(), list_requests())
    assert len(suggestions) == 2
    allocs = sorted(s["allocatedQuantity"] for s in suggestions)
    assert allocs == [5, 10]
    assert sum(allocs) == 15

    for s in suggestions:
        res = confirm_match_handler(
            {
                "body": json.dumps(
                    {
                        "donationId": s["donationId"],
                        "requestId": s["requestId"],
                        "allocatedQuantity": s["allocatedQuantity"],
                    }
                )
            }
        )
        assert res["statusCode"] == 201

    assert get_donation(d_a["donationId"])["status"] == "Fully Allocated"
    assert get_donation(d_b["donationId"])["status"] == "Fully Allocated"
    assert get_request(r["requestId"])["status"] == "Fulfilled"
    assert get_request(r["requestId"])["remainingQuantity"] == 0


def test_multiple_requests_using_one_donation():
    _reset_all()
    d = _add_donation(qty=12, location="New Delhi")
    r_high = _add_request(requester_id="ngo-high", qty=7, location="New Delhi", urgency="High")
    r_low = _add_request(requester_id="ngo-low", qty=7, location="New Delhi", urgency="Low")

    suggestions = find_matches(list_donations(), list_requests())
    assert len(suggestions) == 2
    # High urgency request should get full 7; low urgency gets remaining 5
    by_req = {s["requestId"]: s["allocatedQuantity"] for s in suggestions}
    assert by_req[r_high["requestId"]] == 7
    assert by_req[r_low["requestId"]] == 5
    assert sum(by_req.values()) == 12


def test_duplicate_allocation_prevention():
    _reset_all()
    d = _add_donation(qty=10)
    r = _add_request(qty=10)

    first = confirm_match_handler(
        {"body": json.dumps({"donationId": d["donationId"], "requestId": r["requestId"], "allocatedQuantity": 5})}
    )
    assert first["statusCode"] == 201

    dup = confirm_match_handler(
        {"body": json.dumps({"donationId": d["donationId"], "requestId": r["requestId"], "allocatedQuantity": 3})}
    )
    assert dup["statusCode"] == 409
    assert len(list_matches()) == 1


def test_concurrent_allocation_safety():
    _reset_all()
    d = _add_donation(qty=10)
    r1 = _add_request(requester_id="ngo1", qty=8)
    r2 = _add_request(requester_id="ngo2", qty=8)

    def _try_confirm(req_id):
        return confirm_match_handler(
            {"body": json.dumps({"donationId": d["donationId"], "requestId": req_id, "allocatedQuantity": 8})}
        )["statusCode"]

    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(_try_confirm, [r1["requestId"], r2["requestId"]]))

    # Exactly one request may succeed; the other must receive 409 conflict
    assert sorted(results) == [201, 409]
    assert get_donation(d["donationId"])["availableQuantity"] == 2
    assert len(list_matches()) == 1


def test_list_matches_handler_returns_suggestions_and_confirmed():
    _reset_all()
    _add_donation(qty=10)
    _add_request(qty=10)
    res = list_matches_handler({})
    assert res["statusCode"] == 200
    body = json.loads(res["body"])
    assert len(body["suggestions"]) == 1
    assert len(body["matches"]) == 0
