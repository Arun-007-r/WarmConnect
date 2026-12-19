import { ITEM_CATEGORIES, ITEM_CONDITIONS } from '../constants/donations';

const DONATIONS_KEY = 'warmconnect_local_donations';
const REQUESTS_KEY = 'warmconnect_local_requests';
const MATCHES_KEY = 'warmconnect_local_matches';

const ELIGIBLE_DONATION_STATUSES = ['Available', 'Partially Allocated'];
const ELIGIBLE_REQUEST_STATUSES = ['Pending', 'Partially Fulfilled'];

const URGENCY_SCORES = { High: 10, Medium: 6, Low: 3 };
const URGENCY_RANK = { High: 3, Medium: 2, Low: 1 };

const NEARBY_GROUPS = [
  ['delhi', 'new delhi', 'noida', 'greater noida', 'gurgaon', 'gurugram', 'ghaziabad', 'faridabad'],
  ['mumbai', 'navi mumbai', 'thane', 'pune'],
  ['bengaluru', 'bangalore', 'mysuru', 'mysore'],
  ['chennai', 'kanchipuram', 'vellore'],
  ['kolkata', 'howrah', 'salt lake'],
  ['hyderabad', 'secunderabad'],
];

function readJson(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function writeJson(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function normalize(text) {
  return (text || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function tokenize(text) {
  return new Set(
    normalize(text)
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length > 1)
  );
}

function findRegionGroup(normLoc) {
  for (let i = 0; i < NEARBY_GROUPS.length; i++) {
    if (NEARBY_GROUPS[i].some((city) => normLoc.includes(city))) return i;
  }
  return -1;
}

export function computeLocationScore(donorLoc, reqLoc) {
  const d = normalize(donorLoc);
  const r = normalize(reqLoc);
  if (!d || !r) return 0;
  if (d === r) return 30;

  const dg = findRegionGroup(d);
  const rg = findRegionGroup(r);
  if (dg !== -1 && dg === rg) return 22;

  const dt = tokenize(d);
  const rt = tokenize(r);
  const overlap = [...dt].filter((t) => rt.has(t));
  if (overlap.length > 0) {
    const unionSize = new Set([...dt, ...rt]).size;
    return Math.max(10, Math.min(25, Math.round((25 * overlap.length) / unionSize) + 8));
  }
  return 0;
}

export function computeMatchScore(donation, requestItem) {
  if (!ELIGIBLE_DONATION_STATUSES.includes(donation.status)) return null;
  if (!ELIGIBLE_REQUEST_STATUSES.includes(requestItem.status)) return null;
  if (!ITEM_CATEGORIES.includes(donation.category)) return null;
  if (!ITEM_CONDITIONS.includes(donation.condition)) return null;
  if (donation.category !== requestItem.category) return null;

  const available = Number(donation.availableQuantity || 0);
  const remaining = Number(requestItem.remainingQuantity || 0);
  if (available <= 0 || remaining <= 0) return null;

  const category = 40;
  const location = computeLocationScore(donation.pickupLocation, requestItem.location);
  const quantity =
    available >= remaining ? 20 : Math.max(1, Math.round(20 * (available / remaining)));
  const urgency = URGENCY_SCORES[requestItem.urgency] || 3;

  return {
    totalScore: category + location + quantity + urgency,
    breakdown: { category, location, quantity, urgency },
    suggestedQuantity: Math.min(available, remaining),
  };
}

export function getAllMatches() {
  return readJson(MATCHES_KEY).sort((a, b) =>
    (b.createdAt || '').localeCompare(a.createdAt || '')
  );
}

export function getMatchRecommendations() {
  const donations = readJson(DONATIONS_KEY);
  const requests = readJson(REQUESTS_KEY);
  const existing = readJson(MATCHES_KEY);
  const activePairs = new Set(
    existing
      .filter((m) => m.deliveryStatus !== 'Cancelled')
      .map((m) => `${m.donationId}::${m.requestId}`)
  );

  const candidates = [];
  for (const d of donations) {
    for (const r of requests) {
      if (activePairs.has(`${d.donationId}::${r.requestId}`)) continue;
      const scored = computeMatchScore(d, r);
      if (!scored) continue;
      candidates.push({
        donationId: d.donationId,
        requestId: r.requestId,
        donorId: d.donorId,
        donorName: d.donorName,
        requesterId: r.requesterId,
        requesterName: r.requesterName,
        category: d.category,
        condition: d.condition,
        pickupLocation: d.pickupLocation,
        requestLocation: r.location,
        urgency: r.urgency,
        availableQuantity: Number(d.availableQuantity),
        requestedQuantity: Number(r.quantity),
        remainingQuantity: Number(r.remainingQuantity),
        matchScore: scored.totalScore,
        scoreBreakdown: scored.breakdown,
      });
    }
  }

  candidates.sort((a, b) => {
    if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore;
    if ((URGENCY_RANK[b.urgency] || 0) !== (URGENCY_RANK[a.urgency] || 0)) {
      return (URGENCY_RANK[b.urgency] || 0) - (URGENCY_RANK[a.urgency] || 0);
    }
    return b.scoreBreakdown.location - a.scoreBreakdown.location;
  });

  const availPool = Object.fromEntries(
    donations.map((d) => [d.donationId, Number(d.availableQuantity || 0)])
  );
  const remPool = Object.fromEntries(
    requests.map((r) => [r.requestId, Number(r.remainingQuantity || 0)])
  );

  const recommendations = [];
  for (const c of candidates) {
    const dAvail = availPool[c.donationId] || 0;
    const rRem = remPool[c.requestId] || 0;
    if (dAvail <= 0 || rRem <= 0) continue;
    const allocatedQuantity = Math.min(dAvail, rRem);
    availPool[c.donationId] -= allocatedQuantity;
    remPool[c.requestId] -= allocatedQuantity;
    recommendations.push({ ...c, allocatedQuantity });
  }
  return recommendations;
}

export function confirmMatch({ donationId, requestId, allocatedQuantity }) {
  const donations = readJson(DONATIONS_KEY);
  const requests = readJson(REQUESTS_KEY);
  const matches = readJson(MATCHES_KEY);

  const dIdx = donations.findIndex((d) => d.donationId === donationId);
  const rIdx = requests.findIndex((r) => r.requestId === requestId);
  if (dIdx === -1 || rIdx === -1) {
    throw new Error('Donation or request not found.');
  }

  const donation = donations[dIdx];
  const req = requests[rIdx];

  if (
    matches.some(
      (m) =>
        m.donationId === donationId &&
        m.requestId === requestId &&
        m.deliveryStatus !== 'Cancelled'
    )
  ) {
    throw new Error('An active match already exists for this donation and request.');
  }

  const scored = computeMatchScore(donation, req);
  if (!scored) {
    throw new Error('This donation and request are no longer eligible for matching.');
  }

  const qty = Number(allocatedQuantity ?? scored.suggestedQuantity);
  if (!Number.isInteger(qty) || qty <= 0) {
    throw new Error('Allocated quantity must be a positive whole number.');
  }
  if (qty > Number(donation.availableQuantity)) {
    throw new Error(`Only ${donation.availableQuantity} unit(s) available in this donation.`);
  }
  if (qty > Number(req.remainingQuantity)) {
    throw new Error(`Only ${req.remainingQuantity} unit(s) remaining on this request.`);
  }

  const now = new Date().toISOString();

  const newAvail = Number(donation.availableQuantity) - qty;
  donations[dIdx] = {
    ...donation,
    availableQuantity: newAvail,
    allocatedQuantity: Number(donation.allocatedQuantity || 0) + qty,
    status: newAvail === 0 ? 'Fully Allocated' : 'Partially Allocated',
    updatedAt: now,
  };

  const newRem = Number(req.remainingQuantity) - qty;
  requests[rIdx] = {
    ...req,
    remainingQuantity: newRem,
    fulfilledQuantity: Number(req.fulfilledQuantity || 0) + qty,
    status: newRem === 0 ? 'Fulfilled' : 'Partially Fulfilled',
    updatedAt: now,
  };

  const match = {
    matchId: crypto.randomUUID(),
    donationId,
    requestId,
    donorId: donation.donorId,
    donorName: donation.donorName || '',
    donorPhone: donation.donorPhone || '',
    requesterId: req.requesterId,
    requesterName: req.requesterName || '',
    requesterPhone: req.requesterPhone || '',
    category: donation.category,
    pickupLocation: donation.pickupLocation,
    requestLocation: req.location,
    allocatedQuantity: qty,
    matchScore: scored.totalScore,
    volunteerId: null,
    volunteerName: null,
    deliveryStatus: 'Pending Assignment',
    createdAt: now,
    updatedAt: now,
  };

  writeJson(DONATIONS_KEY, donations);
  writeJson(REQUESTS_KEY, requests);
  writeJson(MATCHES_KEY, [match, ...matches]);
  return match;
}
