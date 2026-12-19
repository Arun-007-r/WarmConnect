"""Smart donation matching Lambda handlers."""

import json
from typing import Any

from ..matching.matcher import compute_match_score, find_matches
from ..response import build_response
from ..storage import (
    AllocationConflictError,
    confirm_match_allocation,
    get_donation,
    get_request,
    list_donations,
    list_matches,
    list_requests,
)


def _parse_body(event: dict[str, Any]) -> dict[str, Any]:
    raw = event.get("body")
    if isinstance(raw, dict):
        return raw
    if not raw:
        return {}
    return json.loads(raw)


def list_matches_handler(event: dict[str, Any], context=None) -> dict[str, Any]:
    """Return both ranked match suggestions and confirmed match records."""
    donations = list_donations()
    requests = list_requests()
    confirmed = list_matches()
    suggestions = find_matches(donations, requests, existing_matches=confirmed)
    return build_response(
        200,
        {
            "suggestions": suggestions,
            "matches": confirmed,
        },
    )


def confirm_match_handler(event: dict[str, Any], context=None) -> dict[str, Any]:
    """Atomically confirm a match allocation between a donation and a request."""
    try:
        data = _parse_body(event)
    except json.JSONDecodeError:
        return build_response(400, {"error": "Invalid JSON body."})

    donation_id = str(data.get("donationId", "")).strip()
    request_id = str(data.get("requestId", "")).strip()
    if not donation_id or not request_id:
        return build_response(400, {"error": "donationId and requestId are required."})

    donation = get_donation(donation_id)
    request_item = get_request(request_id)
    if not donation or not request_item:
        return build_response(404, {"error": "Donation or request not found."})

    scored = compute_match_score(donation, request_item)
    if not scored:
        return build_response(
            409,
            {"error": "Donation and request are no longer eligible for matching."},
        )

    requested_qty = data.get("allocatedQuantity", scored["suggestedQuantity"])
    try:
        allocated_qty = int(requested_qty)
    except (TypeError, ValueError):
        return build_response(400, {"error": "allocatedQuantity must be a positive integer."})
    if allocated_qty <= 0:
        return build_response(400, {"error": "allocatedQuantity must be at least 1."})

    try:
        result = confirm_match_allocation(
            donation_id=donation_id,
            request_id=request_id,
            allocated_qty=allocated_qty,
            match_score=scored["totalScore"],
        )
    except AllocationConflictError as exc:
        return build_response(409, {"error": str(exc)})

    return build_response(201, result)
