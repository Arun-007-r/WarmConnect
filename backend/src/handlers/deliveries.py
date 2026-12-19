"""Volunteer collection and delivery management Lambda handlers (Phase 6)."""

import json
from datetime import datetime, timezone
from typing import Any

from ..constants import DELIVERY_STATUSES
from ..response import build_response
from ..storage import get_donation, get_match, list_matches, save_donation, save_match

ALLOWED_TRANSITIONS = {
    "Assigned": "Pickup Scheduled",
    "Pickup Scheduled": "Picked Up",
    "Picked Up": "Delivered",
}


def _parse_body(event: dict[str, Any]) -> dict[str, Any]:
    raw = event.get("body")
    if isinstance(raw, dict):
        return raw
    if not raw:
        return {}
    return json.loads(raw)


def _sanitize_for_volunteer(match: dict[str, Any], volunteer_id: str) -> dict[str, Any]:
    """Expose donor and NGO contact details ONLY to the assigned volunteer."""
    is_assigned_to_me = match.get("volunteerId") == volunteer_id and bool(volunteer_id)
    record = {
        "matchId": match["matchId"],
        "donationId": match["donationId"],
        "requestId": match["requestId"],
        "category": match["category"],
        "allocatedQuantity": match["allocatedQuantity"],
        "matchScore": match["matchScore"],
        "pickupLocation": match.get("pickupLocation", ""),
        "requestLocation": match.get("requestLocation", ""),
        "volunteerId": match.get("volunteerId"),
        "volunteerName": match.get("volunteerName"),
        "deliveryStatus": match.get("deliveryStatus"),
        "createdAt": match.get("createdAt"),
        "updatedAt": match.get("updatedAt"),
    }
    if is_assigned_to_me:
        record["donorName"] = match.get("donorName", "")
        record["donorPhone"] = match.get("donorPhone", "")
        record["requesterName"] = match.get("requesterName", "")
        record["requesterPhone"] = match.get("requesterPhone", "")
    return record


def list_deliveries_handler(event: dict[str, Any], context=None) -> dict[str, Any]:
    """List available, assigned, and completed deliveries for a volunteer."""
    params = event.get("queryStringParameters") or {}
    volunteer_id = str(params.get("volunteerId", "")).strip()
    if not volunteer_id:
        return build_response(400, {"error": "volunteerId is required."})

    all_matches = list_matches()
    available = [
        _sanitize_for_volunteer(m, volunteer_id)
        for m in all_matches
        if m.get("deliveryStatus") == "Pending Assignment"
        and volunteer_id not in (m.get("rejectedBy") or [])
    ]
    assigned = [
        _sanitize_for_volunteer(m, volunteer_id)
        for m in all_matches
        if m.get("volunteerId") == volunteer_id
        and m.get("deliveryStatus") in {"Assigned", "Pickup Scheduled", "Picked Up"}
    ]
    completed = [
        _sanitize_for_volunteer(m, volunteer_id)
        for m in all_matches
        if m.get("volunteerId") == volunteer_id and m.get("deliveryStatus") == "Delivered"
    ]
    return build_response(
        200,
        {"available": available, "assigned": assigned, "completed": completed},
    )


def assign_delivery_handler(event: dict[str, Any], context=None) -> dict[str, Any]:
    """Allow a volunteer to accept or reject a Pending Assignment match."""
    try:
        data = _parse_body(event)
    except json.JSONDecodeError:
        return build_response(400, {"error": "Invalid JSON body."})

    match_id = str(data.get("matchId", "")).strip()
    volunteer_id = str(data.get("volunteerId", "")).strip()
    volunteer_name = str(data.get("volunteerName", "")).strip()
    action = str(data.get("action", "accept")).strip().lower()

    if not match_id or not volunteer_id:
        return build_response(400, {"error": "matchId and volunteerId are required."})
    if action not in {"accept", "reject"}:
        return build_response(400, {"error": "action must be 'accept' or 'reject'."})

    match = get_match(match_id)
    if not match:
        return build_response(404, {"error": "Match assignment not found."})

    if match.get("deliveryStatus") != "Pending Assignment":
        return build_response(
            409, {"error": "This delivery assignment is no longer available."}
        )

    now = datetime.now(timezone.utc).isoformat()

    if action == "reject":
        rejected = list(match.get("rejectedBy") or [])
        if volunteer_id not in rejected:
            rejected.append(volunteer_id)
        match["rejectedBy"] = rejected
        match["updatedAt"] = now
        save_match(match)
        return build_response(200, {"status": "rejected", "matchId": match_id})

    match["volunteerId"] = volunteer_id
    match["volunteerName"] = volunteer_name
    match["deliveryStatus"] = "Assigned"
    match["updatedAt"] = now
    save_match(match)

    return build_response(
        200,
        {"delivery": _sanitize_for_volunteer(match, volunteer_id)},
    )


def update_delivery_status_handler(event: dict[str, Any], context=None) -> dict[str, Any]:
    """Update delivery status sequentially by the assigned volunteer only."""
    try:
        data = _parse_body(event)
    except json.JSONDecodeError:
        return build_response(400, {"error": "Invalid JSON body."})

    match_id = str(data.get("matchId", "")).strip()
    volunteer_id = str(data.get("volunteerId", "")).strip()
    new_status = str(data.get("status", "")).strip()

    if not match_id or not volunteer_id or not new_status:
        return build_response(
            400, {"error": "matchId, volunteerId, and status are required."}
        )
    if new_status not in DELIVERY_STATUSES:
        return build_response(
            400, {"error": f"status must be one of: {', '.join(DELIVERY_STATUSES)}."}
        )

    match = get_match(match_id)
    if not match:
        return build_response(404, {"error": "Delivery record not found."})

    if match.get("volunteerId") != volunteer_id:
        return build_response(
            403, {"error": "Only the assigned volunteer can update this delivery."}
        )

    current_status = match.get("deliveryStatus")
    expected_next = ALLOWED_TRANSITIONS.get(current_status)
    if new_status != expected_next:
        return build_response(
            409,
            {
                "error": (
                    f"Cannot transition from '{current_status}' to '{new_status}'. "
                    f"Expected next status: '{expected_next}'."
                )
            },
        )

    now = datetime.now(timezone.utc).isoformat()
    match["deliveryStatus"] = new_status
    match["updatedAt"] = now
    save_match(match)

    # Sync linked donation lifecycle status
    if new_status in {"Pickup Scheduled", "Picked Up", "Delivered"}:
        donation = get_donation(match["donationId"])
        if donation:
            donation["status"] = new_status
            donation["updatedAt"] = now
            save_donation(donation)

    return build_response(
        200,
        {"delivery": _sanitize_for_volunteer(match, volunteer_id)},
    )
