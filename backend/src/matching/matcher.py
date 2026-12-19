"""Smart Donation Matching Algorithm for WarmConnect (Phase 5).

Scoring weights (max 100 points):
- Item category match:   40 points (mandatory hard requirement)
- Location similarity:   30 points
- Quantity availability: 20 points
- Request urgency:       10 points

The score is strictly a ranking aid and never overrides mandatory validation
(category match, eligible status, valid condition, and positive quantity).
"""

import re
from typing import Any, Optional

from ..constants import ITEM_CATEGORIES, ITEM_CONDITIONS

ELIGIBLE_DONATION_STATUSES = {"Available", "Partially Allocated"}
ELIGIBLE_REQUEST_STATUSES = {"Pending", "Partially Fulfilled"}

URGENCY_SCORES = {
    "High": 10,
    "Medium": 6,
    "Low": 3,
}

# Lightweight nearby-region groups for simple city proximity matching
NEARBY_GROUPS = [
    {"delhi", "new delhi", "noida", "greater noida", "gurgaon", "gurugram", "ghaziabad", "faridabad"},
    {"mumbai", "navi mumbai", "thane", "pune"},
    {"bengaluru", "bangalore", "mysuru", "mysore"},
    {"chennai", "kanchipuram", "vellore"},
    {"kolkata", "howrah", "salt lake"},
    {"hyderabad", "secunderabad"},
]


def _normalize(text: str) -> str:
    return re.sub(r"\s+", " ", (text or "").strip().lower())


def _tokenize(text: str) -> set[str]:
    return {tok for tok in re.split(r"[^a-z0-9]+", _normalize(text)) if len(tok) > 1}


def _find_region_group(norm_location: str) -> Optional[int]:
    for idx, group in enumerate(NEARBY_GROUPS):
        for city in group:
            if city in norm_location:
                return idx
    return None


def compute_location_score(donor_location: str, request_location: str) -> int:
    """Compute location similarity score (0 to 30)."""
    d_norm = _normalize(donor_location)
    r_norm = _normalize(request_location)
    if not d_norm or not r_norm:
        return 0
    if d_norm == r_norm:
        return 30

    # Same metro / nearby cluster
    d_group = _find_region_group(d_norm)
    r_group = _find_region_group(r_norm)
    if d_group is not None and d_group == r_group:
        return 22

    # Shared location tokens (e.g. "sector 18, noida" vs "noida")
    d_tokens = _tokenize(d_norm)
    r_tokens = _tokenize(r_norm)
    overlap = d_tokens & r_tokens
    if overlap:
        ratio = len(overlap) / max(len(d_tokens | r_tokens), 1)
        return max(10, min(25, round(25 * ratio) + 8))

    return 0


def is_eligible_pair(donation: dict[str, Any], request_item: dict[str, Any]) -> bool:
    """Enforce mandatory hard rules before scoring."""
    if donation.get("status") not in ELIGIBLE_DONATION_STATUSES:
        return False
    if request_item.get("status") not in ELIGIBLE_REQUEST_STATUSES:
        return False
    if donation.get("category") not in ITEM_CATEGORIES:
        return False
    if donation.get("condition") not in ITEM_CONDITIONS:
        return False
    if donation.get("category") != request_item.get("category"):
        return False
    if int(donation.get("availableQuantity", 0)) <= 0:
        return False
    if int(request_item.get("remainingQuantity", 0)) <= 0:
        return False
    return True


def compute_match_score(
    donation: dict[str, Any], request_item: dict[str, Any]
) -> Optional[dict[str, Any]]:
    """Score a single donation-request pair. Returns None if ineligible."""
    if not is_eligible_pair(donation, request_item):
        return None

    available = int(donation["availableQuantity"])
    remaining = int(request_item["remainingQuantity"])

    category_score = 40
    location_score = compute_location_score(
        donation.get("pickupLocation", ""),
        request_item.get("location", ""),
    )

    if available >= remaining:
        quantity_score = 20
    else:
        quantity_score = max(1, round(20 * (available / remaining)))

    urgency_score = URGENCY_SCORES.get(request_item.get("urgency", "Low"), 3)
    total_score = category_score + location_score + quantity_score + urgency_score

    return {
        "totalScore": total_score,
        "breakdown": {
            "category": category_score,
            "location": location_score,
            "quantity": quantity_score,
            "urgency": urgency_score,
        },
        "suggestedQuantity": min(available, remaining),
    }


def find_matches(
    donations: list[dict[str, Any]],
    requests: list[dict[str, Any]],
    existing_matches: Optional[list[dict[str, Any]]] = None,
) -> list[dict[str, Any]]:
    """Generate ranked smart match recommendations across all donations and requests.

    Supports:
    - One request fulfilled by multiple donors.
    - One donation allocated across multiple requests.
    - Duplicate pair prevention against already confirmed active matches.
    - Prioritizes high-urgency requests and higher match scores without ever
      over-allocating available or remaining quantities.
    """
    existing_pairs = {
        (m["donationId"], m["requestId"])
        for m in (existing_matches or [])
        if m.get("deliveryStatus") != "Cancelled"
    }

    # Build all valid scored candidate pairs
    candidates: list[dict[str, Any]] = []
    for d in donations:
        for r in requests:
            pair_key = (d["donationId"], r["requestId"])
            if pair_key in existing_pairs:
                continue
            scored = compute_match_score(d, r)
            if not scored:
                continue
            candidates.append(
                {
                    "donationId": d["donationId"],
                    "requestId": r["requestId"],
                    "donorName": d.get("donorName", ""),
                    "requesterName": r.get("requesterName", ""),
                    "category": d["category"],
                    "condition": d.get("condition", ""),
                    "pickupLocation": d.get("pickupLocation", ""),
                    "requestLocation": r.get("location", ""),
                    "urgency": r.get("urgency", "Low"),
                    "availableQuantity": int(d["availableQuantity"]),
                    "requestedQuantity": int(r["quantity"]),
                    "remainingQuantity": int(r["remainingQuantity"]),
                    "matchScore": scored["totalScore"],
                    "scoreBreakdown": scored["breakdown"],
                }
            )

    # Rank by total score desc, urgency desc, exact/high remaining qty
    urgency_rank = {"High": 3, "Medium": 2, "Low": 1}
    candidates.sort(
        key=lambda c: (
            c["matchScore"],
            urgency_rank.get(c["urgency"], 0),
            c["scoreBreakdown"]["location"],
        ),
        reverse=True,
    )

    # Greedily allocate using simulated remaining pools so recommendations never over-allocate
    avail_pool = {d["donationId"]: int(d.get("availableQuantity", 0)) for d in donations}
    rem_pool = {r["requestId"]: int(r.get("remainingQuantity", 0)) for r in requests}

    recommendations: list[dict[str, Any]] = []
    for c in candidates:
        d_avail = avail_pool.get(c["donationId"], 0)
        r_rem = rem_pool.get(c["requestId"], 0)
        if d_avail <= 0 or r_rem <= 0:
            continue
        alloc = min(d_avail, r_rem)
        avail_pool[c["donationId"]] -= alloc
        rem_pool[c["requestId"]] -= alloc
        recommendations.append({**c, "allocatedQuantity": alloc})

    return recommendations
