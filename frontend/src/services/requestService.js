import { ITEM_CATEGORIES } from '../constants/donations';
import { URGENCY_LEVELS } from '../constants/requests';

const REQUESTS_KEY = 'warmconnect_local_requests';

function readAll() {
  try {
    const raw = localStorage.getItem(REQUESTS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function writeAll(items) {
  localStorage.setItem(REQUESTS_KEY, JSON.stringify(items));
}

function validateFields({ category, quantity, location, urgency }) {
  if (!ITEM_CATEGORIES.includes(category)) {
    throw new Error('Please select a valid item category.');
  }
  const qty = Number(quantity);
  if (!Number.isInteger(qty) || qty <= 0) {
    throw new Error('Required quantity must be a positive whole number.');
  }
  if (!location || !location.trim()) {
    throw new Error('Location is required.');
  }
  if (!URGENCY_LEVELS.includes(urgency)) {
    throw new Error('Please select a valid urgency level.');
  }
  return qty;
}

export function getAllRequests() {
  return readAll().sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
}

export function getRequestsByRequester(requesterId) {
  return getAllRequests().filter((r) => r.requesterId === requesterId);
}

export function createRequest({ requester, category, quantity, location, urgency, notes }) {
  if (!requester?.userId) {
    throw new Error('You must be signed in as an NGO / Recipient to submit a request.');
  }
  const qty = validateFields({ category, quantity, location, urgency });
  const now = new Date().toISOString();

  const requestItem = {
    requestId: crypto.randomUUID(),
    requesterId: requester.userId,
    requesterName: requester.name,
    requesterPhone: requester.phone || '',
    category,
    quantity: qty,
    fulfilledQuantity: 0,
    remainingQuantity: qty,
    location: location.trim(),
    urgency,
    notes: (notes || '').trim(),
    status: 'Pending',
    createdAt: now,
    updatedAt: now,
  };

  const all = readAll();
  writeAll([requestItem, ...all]);
  return requestItem;
}

export function updateRequest(
  requestId,
  requesterId,
  { category, quantity, location, urgency, notes }
) {
  const all = readAll();
  const index = all.findIndex((r) => r.requestId === requestId);
  if (index === -1) throw new Error('Request not found.');

  const existing = all[index];
  if (existing.requesterId !== requesterId) {
    throw new Error('You can only edit your own requests.');
  }
  if (existing.status !== 'Pending') {
    throw new Error('Only Pending unfulfilled requests can be edited.');
  }

  const qty = validateFields({ category, quantity, location, urgency });
  const updated = {
    ...existing,
    category,
    quantity: qty,
    remainingQuantity: qty,
    location: location.trim(),
    urgency,
    notes: (notes || '').trim(),
    updatedAt: new Date().toISOString(),
  };

  all[index] = updated;
  writeAll(all);
  return updated;
}

export function cancelRequest(requestId, requesterId) {
  const all = readAll();
  const index = all.findIndex((r) => r.requestId === requestId);
  if (index === -1) throw new Error('Request not found.');

  const existing = all[index];
  if (existing.requesterId !== requesterId) {
    throw new Error('You can only cancel your own requests.');
  }
  if (existing.status !== 'Pending') {
    throw new Error('Only Pending unfulfilled requests can be cancelled.');
  }

  const cancelled = {
    ...existing,
    status: 'Cancelled',
    remainingQuantity: 0,
    updatedAt: new Date().toISOString(),
  };
  all[index] = cancelled;
  writeAll(all);
  return cancelled;
}
