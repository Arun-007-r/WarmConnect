"""Live dashboard statistics Lambda handler (Phase 7)."""

from collections import Counter
from typing import Any

from ..response import build_response
from ..storage import list_donations, list_matches, list_requests


def compute_dashboard_stats(
    donations: list[dict[str, Any]],
    requests: list[dict[str, Any]],
    matches: list[dict[str, Any]],
    role: str = "",
    user_id: str = "",
) -> dict[str, Any]:
    """Compute real-time platform and role-specific dashboard statistics."""
    active_donations = [d for d in donations if d.get("status") != "Cancelled"]
    active_requests = [r for r in requests if r.get("status") != "Cancelled"]

    overall = {
        "totalDonations": len(active_donations),
        "totalRequests": len(active_requests),
        "availableDonations": sum(
            1 for d in active_donations if d.get("status") == "Available"
        ),
        "matchedDonations": len(matches),
        "pendingDeliveries": sum(
            1
            for m in matches
            if m.get("deliveryStatus")
            in {"Pending Assignment", "Assigned", "Pickup Scheduled", "Picked Up"}
        ),
        "completedDeliveries": sum(
            1 for m in matches if m.get("deliveryStatus") == "Delivered"
        ),
    }

    role_stats: dict[str, Any] = {}
    if role == "donor" and user_id:
        my_donations = [d for d in donations if d.get("donorId") == user_id]
        non_cancelled = [d for d in my_donations if d.get("status") != "Cancelled"]
        role_stats = {
            "myDonations": len(non_cancelled),
            "availableQuantity": sum(int(d.get("availableQuantity", 0)) for d in non_cancelled),
            "allocatedQuantity": sum(int(d.get("allocatedQuantity", 0)) for d in non_cancelled),
            "statusBreakdown": dict(Counter(d.get("status", "Unknown") for d in my_donations)),
        }
    elif role == "ngo" and user_id:
        my_requests = [r for r in requests if r.get("requesterId") == user_id]
        non_cancelled = [r for r in my_requests if r.get("status") != "Cancelled"]
        role_stats = {
            "myRequests": len(non_cancelled),
            "fulfilledQuantity": sum(int(r.get("fulfilledQuantity", 0)) for r in non_cancelled),
            "remainingQuantity": sum(int(r.get("remainingQuantity", 0)) for r in non_cancelled),
            "statusBreakdown": dict(Counter(r.get("status", "Unknown") for r in my_requests)),
        }
    elif role == "volunteer" and user_id:
        my_matches = [m for m in matches if m.get("volunteerId") == user_id]
        role_stats = {
            "assignedDeliveries": sum(
                1
                for m in my_matches
                if m.get("deliveryStatus") in {"Assigned", "Pickup Scheduled", "Picked Up"}
            ),
            "pendingPickups": sum(
                1
                for m in my_matches
                if m.get("deliveryStatus") in {"Assigned", "Pickup Scheduled"}
            ),
            "completedDeliveries": sum(
                1 for m in my_matches if m.get("deliveryStatus") == "Delivered"
            ),
        }

    return {"overall": overall, "roleStats": role_stats}


def dashboard_stats_handler(event: dict[str, Any], context=None) -> dict[str, Any]:
    """GET /dashboard/stats handler returning live aggregated statistics."""
    params = event.get("queryStringParameters") or {}
    role = str(params.get("role", "")).strip().lower()
    user_id = str(params.get("userId", "")).strip()

    stats = compute_dashboard_stats(
        donations=list_donations(),
        requests=list_requests(),
        matches=list_matches(),
        role=role,
        user_id=user_id,
    )
    return build_response(200, stats)
