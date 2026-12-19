"""Donation management Lambda handlers for the Donor module."""

import json
import uuid
from datetime import datetime, timezone
from typing import Any

from ..constants import ITEM_CATEGORIES, ITEM_CONDITIONS
from ..response import build_response
from ..storage import get_donation, list_donations, save_donation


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
        raise ValueError("Quantity must be a positive whole number.")
    if qty <= 0:
        raise ValueError("Quantity must be at least 1.")
    return qty


def create_donation_handler(event: dict[str, Any], context=None) -> dict[str, Any]:
    """Create a new winter-essential donation record."""
    try:
        data = _parse_body(event)
    except json.JSONDecodeError:
        return build_response(400, {"error": "Invalid JSON body."})

    donor_id = str(data.get("donorId", "")).strip()
    donor_name = str(data.get("donorName", "")).strip()
    donor_phone = str(data.get("donorPhone", "")).strip()
    category = str(data.get("category", "")).strip()
    condition = str(data.get("condition", "")).strip()
    pickup_location = str(data.get("pickupLocation", "")).strip()
    description = str(data.get("description", "")).strip()
    image_url = str(data.get("imageUrl", "")).strip() or None

    if not donor_id:
        return build_response(401, {"error": "Donor identity is required."})
    if category not in ITEM_CATEGORIES:
        return build_response(
            400, {"error": f"Category must be one of: {', '.join(ITEM_CATEGORIES)}."}
        )
    if condition not in ITEM_CONDITIONS:
        return build_response(
            400, {"error": f"Condition must be one of: {', '.join(ITEM_CONDITIONS)}."}
        )
    if not pickup_location:
        return build_response(400, {"error": "Pickup location is required."})

    try:
        quantity = _validate_quantity(data.get("quantity"))
    except ValueError as exc:
        return build_response(400, {"error": str(exc)})

    now = datetime.now(timezone.utc).isoformat()
    donation = {
        "donationId": str(uuid.uuid4()),
        "donorId": donor_id,
        "donorName": donor_name,
        "donorPhone": donor_phone,
        "category": category,
        "quantity": quantity,
        "availableQuantity": quantity,
        "allocatedQuantity": 0,
        "condition": condition,
        "pickupLocation": pickup_location,
        "description": description,
        "imageUrl": image_url,
        "status": "Available",
        "createdAt": now,
        "updatedAt": now,
    }
    save_donation(donation)
    return build_response(201, {"donation": donation})


def list_donations_handler(event: dict[str, Any], context=None) -> dict[str, Any]:
    """List donations with optional query parameter filters."""
    params = event.get("queryStringParameters") or {}
    items = list_donations(
        donor_id=params.get("donorId"),
        category=params.get("category"),
        status=params.get("status"),
    )
    return build_response(200, {"donations": items})


def update_donation_handler(event: dict[str, Any], context=None) -> dict[str, Any]:
    """Edit or cancel an Available donation owned by the requesting donor."""
    path_params = event.get("pathParameters") or {}
    donation_id = str(path_params.get("id", "")).strip()
    if not donation_id:
        return build_response(400, {"error": "Donation ID is required."})

    try:
        data = _parse_body(event)
    except json.JSONDecodeError:
        return build_response(400, {"error": "Invalid JSON body."})

    existing = get_donation(donation_id)
    if not existing:
        return build_response(404, {"error": "Donation not found."})

    actor_id = str(data.get("donorId", "")).strip()
    if actor_id and actor_id != existing["donorId"]:
        return build_response(403, {"error": "You can only modify your own donations."})

    if existing["status"] != "Available":
        return build_response(
            409,
            {"error": "Only donations with status 'Available' can be edited or cancelled."},
        )

    # Handle cancellation
    if data.get("status") == "Cancelled":
        existing["status"] = "Cancelled"
        existing["availableQuantity"] = 0
        existing["updatedAt"] = datetime.now(timezone.utc).isoformat()
        save_donation(existing)
        return build_response(200, {"donation": existing})

    # Handle editable fields
    if "category" in data:
        category = str(data["category"]).strip()
        if category not in ITEM_CATEGORIES:
            return build_response(
                400, {"error": f"Category must be one of: {', '.join(ITEM_CATEGORIES)}."}
            )
        existing["category"] = category

    if "condition" in data:
        condition = str(data["condition"]).strip()
        if condition not in ITEM_CONDITIONS:
            return build_response(
                400, {"error": f"Condition must be one of: {', '.join(ITEM_CONDITIONS)}."}
            )
        existing["condition"] = condition

    if "quantity" in data:
        try:
            qty = _validate_quantity(data["quantity"])
        except ValueError as exc:
            return build_response(400, {"error": str(exc)})
        existing["quantity"] = qty
        existing["availableQuantity"] = qty

    if "pickupLocation" in data:
        location = str(data["pickupLocation"]).strip()
        if not location:
            return build_response(400, {"error": "Pickup location is required."})
        existing["pickupLocation"] = location

    if "description" in data:
        existing["description"] = str(data["description"]).strip()

    if "imageUrl" in data:
        existing["imageUrl"] = str(data["imageUrl"]).strip() or None

    existing["updatedAt"] = datetime.now(timezone.utc).isoformat()
    save_donation(existing)
    return build_response(200, {"donation": existing})
