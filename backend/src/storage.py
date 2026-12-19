"""Storage abstraction supporting local development mode and Amazon DynamoDB.

When APP_ENV=local (default), records are stored in-memory with a threading.Lock
for race-free match allocations. When APP_ENV is set to a cloud environment,
operations use Amazon DynamoDB via boto3 (including conditional transactions).
"""

import threading
import uuid
from datetime import datetime, timezone
from typing import Any, Optional

from .config import (
    AWS_REGION,
    DONATIONS_TABLE,
    MATCHES_TABLE,
    REQUESTS_TABLE,
    is_local_mode,
)

_LOCAL_LOCK = threading.Lock()
_LOCAL_DONATIONS: dict[str, dict[str, Any]] = {}
_LOCAL_REQUESTS: dict[str, dict[str, Any]] = {}
_LOCAL_MATCHES: dict[str, dict[str, Any]] = {}


class AllocationConflictError(Exception):
    """Raised when an allocation violates stock, status, or duplicate rules."""


def reset_local_donations() -> None:
    """Clear local in-memory donations (used by unit tests)."""
    _LOCAL_DONATIONS.clear()


def reset_local_requests() -> None:
    """Clear local in-memory requests (used by unit tests)."""
    _LOCAL_REQUESTS.clear()


def reset_local_matches() -> None:
    """Clear local in-memory matches (used by unit tests)."""
    _LOCAL_MATCHES.clear()


def _get_dynamodb_table(table_name: str):
    import boto3

    dynamodb = boto3.resource("dynamodb", region_name=AWS_REGION)
    return dynamodb.Table(table_name)


def save_donation(item: dict[str, Any]) -> dict[str, Any]:
    """Insert or overwrite a donation record."""
    if is_local_mode():
        _LOCAL_DONATIONS[item["donationId"]] = dict(item)
        return dict(item)
    table = _get_dynamodb_table(DONATIONS_TABLE)
    table.put_item(Item=item)
    return item


def get_donation(donation_id: str) -> Optional[dict[str, Any]]:
    """Fetch a single donation by ID."""
    if is_local_mode():
        record = _LOCAL_DONATIONS.get(donation_id)
        return dict(record) if record else None
    table = _get_dynamodb_table(DONATIONS_TABLE)
    res = table.get_item(Key={"donationId": donation_id})
    return res.get("Item")


def list_donations(
    donor_id: Optional[str] = None,
    category: Optional[str] = None,
    status: Optional[str] = None,
) -> list[dict[str, Any]]:
    """List donations with optional filtering by donor, category, or status."""
    if is_local_mode():
        items = [dict(v) for v in _LOCAL_DONATIONS.values()]
    else:
        table = _get_dynamodb_table(DONATIONS_TABLE)
        items = table.scan().get("Items", [])

    if donor_id:
        items = [i for i in items if i.get("donorId") == donor_id]
    if category:
        items = [i for i in items if i.get("category") == category]
    if status:
        items = [i for i in items if i.get("status") == status]

    items.sort(key=lambda x: x.get("createdAt", ""), reverse=True)
    return items


def save_request(item: dict[str, Any]) -> dict[str, Any]:
    """Insert or overwrite a winter aid request record."""
    if is_local_mode():
        _LOCAL_REQUESTS[item["requestId"]] = dict(item)
        return dict(item)
    table = _get_dynamodb_table(REQUESTS_TABLE)
    table.put_item(Item=item)
    return item


def get_request(request_id: str) -> Optional[dict[str, Any]]:
    """Fetch a single aid request by ID."""
    if is_local_mode():
        record = _LOCAL_REQUESTS.get(request_id)
        return dict(record) if record else None
    table = _get_dynamodb_table(REQUESTS_TABLE)
    res = table.get_item(Key={"requestId": request_id})
    return res.get("Item")


def list_requests(
    requester_id: Optional[str] = None,
    category: Optional[str] = None,
    status: Optional[str] = None,
) -> list[dict[str, Any]]:
    """List aid requests with optional filtering by requester, category, or status."""
    if is_local_mode():
        items = [dict(v) for v in _LOCAL_REQUESTS.values()]
    else:
        table = _get_dynamodb_table(REQUESTS_TABLE)
        items = table.scan().get("Items", [])

    if requester_id:
        items = [i for i in items if i.get("requesterId") == requester_id]
    if category:
        items = [i for i in items if i.get("category") == category]
    if status:
        items = [i for i in items if i.get("status") == status]

    items.sort(key=lambda x: x.get("createdAt", ""), reverse=True)
    return items


def save_match(item: dict[str, Any]) -> dict[str, Any]:
    """Insert or overwrite a match record."""
    if is_local_mode():
        _LOCAL_MATCHES[item["matchId"]] = dict(item)
        return dict(item)
    table = _get_dynamodb_table(MATCHES_TABLE)
    table.put_item(Item=item)
    return item


def get_match(match_id: str) -> Optional[dict[str, Any]]:
    """Fetch a single match record by ID."""
    if is_local_mode():
        record = _LOCAL_MATCHES.get(match_id)
        return dict(record) if record else None
    table = _get_dynamodb_table(MATCHES_TABLE)
    res = table.get_item(Key={"matchId": match_id})
    return res.get("Item")


def list_matches() -> list[dict[str, Any]]:
    """List all match records ordered newest first."""
    if is_local_mode():
        items = [dict(v) for v in _LOCAL_MATCHES.values()]
    else:
        table = _get_dynamodb_table(MATCHES_TABLE)
        items = table.scan().get("Items", [])
    items.sort(key=lambda x: x.get("createdAt", ""), reverse=True)
    return items


def confirm_match_allocation(
    donation_id: str,
    request_id: str,
    allocated_qty: int,
    match_score: int,
) -> dict[str, Any]:
    """Atomically allocate donation quantity to a request and record the match.

    Local mode uses a threading.Lock to guarantee race-free updates.
    AWS mode uses DynamoDB transact_write_items with conditional expressions.
    """
    if is_local_mode():
        with _LOCAL_LOCK:
            donation = _LOCAL_DONATIONS.get(donation_id)
            req = _LOCAL_REQUESTS.get(request_id)
            if not donation or not req:
                raise AllocationConflictError("Donation or request not found.")

            if any(
                m["donationId"] == donation_id
                and m["requestId"] == request_id
                and m.get("deliveryStatus") != "Cancelled"
                for m in _LOCAL_MATCHES.values()
            ):
                raise AllocationConflictError(
                    "An active match already exists for this donation and request."
                )

            if donation["category"] != req["category"]:
                raise AllocationConflictError("Item category mismatch.")

            avail = int(donation.get("availableQuantity", 0))
            rem = int(req.get("remainingQuantity", 0))
            if allocated_qty > avail:
                raise AllocationConflictError(
                    f"Cannot allocate {allocated_qty}; only {avail} available."
                )
            if allocated_qty > rem:
                raise AllocationConflictError(
                    f"Cannot allocate {allocated_qty}; only {rem} remaining on request."
                )

            now = datetime.now(timezone.utc).isoformat()

            new_avail = avail - allocated_qty
            new_alloc = int(donation.get("allocatedQuantity", 0)) + allocated_qty
            donation["availableQuantity"] = new_avail
            donation["allocatedQuantity"] = new_alloc
            donation["status"] = "Fully Allocated" if new_avail == 0 else "Partially Allocated"
            donation["updatedAt"] = now

            new_rem = rem - allocated_qty
            new_fulfilled = int(req.get("fulfilledQuantity", 0)) + allocated_qty
            req["remainingQuantity"] = new_rem
            req["fulfilledQuantity"] = new_fulfilled
            req["status"] = "Fulfilled" if new_rem == 0 else "Partially Fulfilled"
            req["updatedAt"] = now

            match = {
                "matchId": str(uuid.uuid4()),
                "donationId": donation_id,
                "requestId": request_id,
                "donorId": donation["donorId"],
                "donorName": donation.get("donorName", ""),
                "donorPhone": donation.get("donorPhone", ""),
                "requesterId": req["requesterId"],
                "requesterName": req.get("requesterName", ""),
                "requesterPhone": req.get("requesterPhone", ""),
                "category": donation["category"],
                "pickupLocation": donation.get("pickupLocation", ""),
                "requestLocation": req.get("location", ""),
                "allocatedQuantity": allocated_qty,
                "matchScore": match_score,
                "volunteerId": None,
                "volunteerName": None,
                "deliveryStatus": "Pending Assignment",
                "createdAt": now,
                "updatedAt": now,
            }
            _LOCAL_MATCHES[match["matchId"]] = match
            return {
                "match": dict(match),
                "donation": dict(donation),
                "request": dict(req),
            }

    # AWS DynamoDB conditional transaction
    import boto3

    client = boto3.client("dynamodb", region_name=AWS_REGION)
    match_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc).isoformat()
    donation = get_donation(donation_id)
    req = get_request(request_id)
    if not donation or not req:
        raise AllocationConflictError("Donation or request not found.")

    new_d_status = (
        "Fully Allocated"
        if int(donation["availableQuantity"]) - allocated_qty == 0
        else "Partially Allocated"
    )
    new_r_status = (
        "Fulfilled"
        if int(req["remainingQuantity"]) - allocated_qty == 0
        else "Partially Fulfilled"
    )

    try:
        client.transact_write_items(
            TransactItems=[
                {
                    "Update": {
                        "TableName": DONATIONS_TABLE,
                        "Key": {"donationId": {"S": donation_id}},
                        "UpdateExpression": (
                            "SET availableQuantity = availableQuantity - :qty, "
                            "allocatedQuantity = allocatedQuantity + :qty, "
                            "#st = :st, updatedAt = :now"
                        ),
                        "ConditionExpression": "availableQuantity >= :qty",
                        "ExpressionAttributeNames": {"#st": "status"},
                        "ExpressionAttributeValues": {
                            ":qty": {"N": str(allocated_qty)},
                            ":st": {"S": new_d_status},
                            ":now": {"S": now},
                        },
                    }
                },
                {
                    "Update": {
                        "TableName": REQUESTS_TABLE,
                        "Key": {"requestId": {"S": request_id}},
                        "UpdateExpression": (
                            "SET remainingQuantity = remainingQuantity - :qty, "
                            "fulfilledQuantity = fulfilledQuantity + :qty, "
                            "#st = :st, updatedAt = :now"
                        ),
                        "ConditionExpression": "remainingQuantity >= :qty",
                        "ExpressionAttributeNames": {"#st": "status"},
                        "ExpressionAttributeValues": {
                            ":qty": {"N": str(allocated_qty)},
                            ":st": {"S": new_r_status},
                            ":now": {"S": now},
                        },
                    }
                },
                {
                    "Put": {
                        "TableName": MATCHES_TABLE,
                        "Item": {
                            "matchId": {"S": match_id},
                            "donationId": {"S": donation_id},
                            "requestId": {"S": request_id},
                            "category": {"S": donation["category"]},
                            "allocatedQuantity": {"N": str(allocated_qty)},
                            "matchScore": {"N": str(match_score)},
                            "deliveryStatus": {"S": "Pending Assignment"},
                            "createdAt": {"S": now},
                        },
                        "ConditionExpression": "attribute_not_exists(matchId)",
                    }
                },
            ]
        )
    except Exception as exc:
        raise AllocationConflictError(f"Concurrent allocation failed: {exc}") from exc

    return {
        "match": get_match(match_id),
        "donation": get_donation(donation_id),
        "request": get_request(request_id),
    }
