"""Winter aid request Lambda handlers for the NGO / Recipient module."""

import json
import uuid
from datetime import datetime, timezone
from typing import Any

from ..constants import ITEM_CATEGORIES, URGENCY_LEVELS
from ..response import build_response
from ..storage import get_request, list_requests, save_request


def _parse_body(event: dict[str, Any]) -> dict[str, Any]:
    raw = event.get("body")
    if isinstance(raw, dict):
        return raw
    if not raw:
        return {}
    return json.loads(raw)


def _validate_quantity(value: Any) -> int:
    try:
        qty = int(value)
    except (TypeError, ValueError):
        raise ValueError("Required quantity must be a positive whole number.")
    if qty <= 0:
        raise ValueError("Required quantity must be at least 1.")
    return qty


def create_request_handler(event: dict[str, Any], context=None) -> dict[str, Any]:
    """Create a new winter aid request record."""
    try:
        data = _parse_body(event)
    except json.JSONDecodeError:
        return build_response(400, {"error": "Invalid JSON body."})

    requester_id = str(data.get("requesterId", "")).strip()
    requester_name = str(data.get("requesterName", "")).strip()
    requester_phone = str(data.get("requesterPhone", "")).strip()
    category = str(data.get("category", "")).strip()
    location = str(data.get("location", "")).strip()
    urgency = str(data.get("urgency", "")).strip()
    notes = str(data.get("notes", "")).strip()

    if not requester_id:
        return build_response(401, {"error": "Requester identity is required."})
    if category not in ITEM_CATEGORIES:
        return build_response(
            400, {"error": f"Category must be one of: {', '.join(ITEM_CATEGORIES)}."}
        )
    if urgency not in URGENCY_LEVELS:
        return build_response(
            400, {"error": f"Urgency must be one of: {', '.join(URGENCY_LEVELS)}."}
        )
    if not location:
        return build_response(400, {"error": "Location is required."})

    try:
        quantity = _validate_quantity(data.get("quantity"))
    except ValueError as exc:
        return build_response(400, {"error": str(exc)})

    now = datetime.now(timezone.utc).isoformat()
    request_item = {
        "requestId": str(uuid.uuid4()),
        "requesterId": requester_id,
        "requesterName": requester_name,
        "requesterPhone": requester_phone,
        "category": category,
        "quantity": quantity,
        "fulfilledQuantity": 0,
        "remainingQuantity": quantity,
        "location": location,
        "urgency": urgency,
        "notes": notes,
        "status": "Pending",
        "createdAt": now,
        "updatedAt": now,
    }
    save_request(request_item)
    return build_response(201, {"request": request_item})


def list_requests_handler(event: dict[str, Any], context=None) -> dict[str, Any]:
    """List winter aid requests with optional query parameter filters."""
    params = event.get("queryStringParameters") or {}
    items = list_requests(
        requester_id=params.get("requesterId"),
        category=params.get("category"),
        status=params.get("status"),
    )
    return build_response(200, {"requests": items})


def update_request_handler(event: dict[str, Any], context=None) -> dict[str, Any]:
    """Edit or cancel a Pending request owned by the requesting NGO/recipient."""
    path_params = event.get("pathParameters") or {}
    request_id = str(path_params.get("id", "")).strip()
    if not request_id:
        return build_response(400, {"error": "Request ID is required."})

    try:
        data = _parse_body(event)
    except json.JSONDecodeError:
        return build_response(400, {"error": "Invalid JSON body."})

    existing = get_request(request_id)
    if not existing:
        return build_response(404, {"error": "Request not found."})

    actor_id = str(data.get("requesterId", "")).strip()
    if actor_id and actor_id != existing["requesterId"]:
        return build_response(403, {"error": "You can only modify your own requests."})

    if existing["status"] != "Pending":
        return build_response(
            409,
            {"error": "Only unfulfilled requests with status 'Pending' can be edited or cancelled."},
        )

    if data.get("status") == "Cancelled":
        existing["status"] = "Cancelled"
        existing["remainingQuantity"] = 0
        existing["updatedAt"] = datetime.now(timezone.utc).isoformat()
        save_request(existing)
        return build_response(200, {"request": existing})

    if "category" in data:
        category = str(data["category"]).strip()
        if category not in ITEM_CATEGORIES:
            return build_response(
                400, {"error": f"Category must be one of: {', '.join(ITEM_CATEGORIES)}."}
            )
        existing["category"] = category

    if "urgency" in data:
        urgency = str(data["urgency"]).strip()
        if urgency not in URGENCY_LEVELS:
            return build_response(
                400, {"error": f"Urgency must be one of: {', '.join(URGENCY_LEVELS)}."}
            )
        existing["urgency"] = urgency

    if "quantity" in data:
        try:
            qty = _validate_quantity(data["quantity"])
        except ValueError as exc:
            return build_response(400, {"error": str(exc)})
        existing["quantity"] = qty
        existing["remainingQuantity"] = qty

    if "location" in data:
        location = str(data["location"]).strip()
        if not location:
            return build_response(400, {"error": "Location is required."})
        existing["location"] = location

    if "notes" in data:
        existing["notes"] = str(data["notes"]).strip()

    existing["updatedAt"] = datetime.now(timezone.utc).isoformat()
    save_request(existing)
    return build_response(200, {"request": existing})
