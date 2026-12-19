const MATCHES_KEY = 'warmconnect_local_matches';
const DONATIONS_KEY = 'warmconnect_local_donations';

const ALLOWED_TRANSITIONS = {
  Assigned: 'Pickup Scheduled',
  'Pickup Scheduled': 'Picked Up',
  'Picked Up': 'Delivered',
};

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

function sanitizeForVolunteer(match, volunteerId) {
  const isAssignedToMe = Boolean(volunteerId) && match.volunteerId === volunteerId;
  const base = {
    matchId: match.matchId,
    donationId: match.donationId,
    requestId: match.requestId,
    category: match.category,
    allocatedQuantity: match.allocatedQuantity,
    matchScore: match.matchScore,
    pickupLocation: match.pickupLocation,
    requestLocation: match.requestLocation,
    volunteerId: match.volunteerId,
    volunteerName: match.volunteerName,
    deliveryStatus: match.deliveryStatus,
    createdAt: match.createdAt,
    updatedAt: match.updatedAt,
  };
  if (isAssignedToMe) {
    base.donorName = match.donorName || '';
    base.donorPhone = match.donorPhone || '';
    base.requesterName = match.requesterName || '';
    base.requesterPhone = match.requesterPhone || '';
  }
  return base;
}

export function getNextDeliveryStatus(currentStatus) {
  return ALLOWED_TRANSITIONS[currentStatus] || null;
}

export function getDeliveriesForVolunteer(volunteerId) {
  const matches = readJson(MATCHES_KEY);
  return {
    available: matches
      .filter(
        (m) =>
          m.deliveryStatus === 'Pending Assignment' &&
          !(m.rejectedBy || []).includes(volunteerId)
      )
      .map((m) => sanitizeForVolunteer(m, volunteerId)),
    assigned: matches
      .filter(
        (m) =>
          m.volunteerId === volunteerId &&
          ['Assigned', 'Pickup Scheduled', 'Picked Up'].includes(m.deliveryStatus)
      )
      .map((m) => sanitizeForVolunteer(m, volunteerId)),
    completed: matches
      .filter((m) => m.volunteerId === volunteerId && m.deliveryStatus === 'Delivered')
      .map((m) => sanitizeForVolunteer(m, volunteerId)),
  };
}

export function acceptDelivery(matchId, volunteer) {
  const matches = readJson(MATCHES_KEY);
  const idx = matches.findIndex((m) => m.matchId === matchId);
  if (idx === -1) throw new Error('Assignment not found.');
  if (matches[idx].deliveryStatus !== 'Pending Assignment') {
    throw new Error('This delivery assignment is no longer available.');
  }

  matches[idx] = {
    ...matches[idx],
    volunteerId: volunteer.userId,
    volunteerName: volunteer.name,
    deliveryStatus: 'Assigned',
    updatedAt: new Date().toISOString(),
  };
  writeJson(MATCHES_KEY, matches);
  return sanitizeForVolunteer(matches[idx], volunteer.userId);
}

export function rejectDelivery(matchId, volunteerId) {
  const matches = readJson(MATCHES_KEY);
  const idx = matches.findIndex((m) => m.matchId === matchId);
  if (idx === -1) throw new Error('Assignment not found.');
  if (matches[idx].deliveryStatus !== 'Pending Assignment') {
    throw new Error('This delivery assignment is no longer available.');
  }

  const rejectedBy = [...new Set([...(matches[idx].rejectedBy || []), volunteerId])];
  matches[idx] = {
    ...matches[idx],
    rejectedBy,
    updatedAt: new Date().toISOString(),
  };
  writeJson(MATCHES_KEY, matches);
}

export function advanceDeliveryStatus(matchId, volunteerId, newStatus) {
  const matches = readJson(MATCHES_KEY);
  const idx = matches.findIndex((m) => m.matchId === matchId);
  if (idx === -1) throw new Error('Delivery record not found.');

  const match = matches[idx];
  if (match.volunteerId !== volunteerId) {
    throw new Error('Only the assigned volunteer can update this delivery.');
  }
  const expected = ALLOWED_TRANSITIONS[match.deliveryStatus];
  if (newStatus !== expected) {
    throw new Error(`Invalid status change. Expected next status: ${expected}.`);
  }

  const now = new Date().toISOString();
  matches[idx] = { ...match, deliveryStatus: newStatus, updatedAt: now };
  writeJson(MATCHES_KEY, matches);

  // Sync linked donation lifecycle status
  if (['Pickup Scheduled', 'Picked Up', 'Delivered'].includes(newStatus)) {
    const donations = readJson(DONATIONS_KEY);
    const dIdx = donations.findIndex((d) => d.donationId === match.donationId);
    if (dIdx !== -1) {
      donations[dIdx] = { ...donations[dIdx], status: newStatus, updatedAt: now };
      writeJson(DONATIONS_KEY, donations);
    }
  }
  return sanitizeForVolunteer(matches[idx], volunteerId);
}
