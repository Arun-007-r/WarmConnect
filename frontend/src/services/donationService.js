import { ITEM_CATEGORIES, ITEM_CONDITIONS } from '../constants/donations';

const DONATIONS_KEY = 'warmconnect_local_donations';

function readAll() {
  try {
    const raw = localStorage.getItem(DONATIONS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function writeAll(items) {
  localStorage.setItem(DONATIONS_KEY, JSON.stringify(items));
}

function validateFields({ category, quantity, condition, pickupLocation }) {
  if (!ITEM_CATEGORIES.includes(category)) {
    throw new Error('Please select a valid item category.');
  }
  const qty = Number(quantity);
  if (!Number.isInteger(qty) || qty <= 0) {
    throw new Error('Quantity must be a positive whole number.');
  }
  if (!ITEM_CONDITIONS.includes(condition)) {
    throw new Error('Please select a valid item condition.');
  }
  if (!pickupLocation || !pickupLocation.trim()) {
    throw new Error('Pickup location is required.');
  }
  return qty;
}

export function getAllDonations() {
  return readAll().sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
}

export function getDonationsByDonor(donorId) {
  return getAllDonations().filter((d) => d.donorId === donorId);
}

export function createDonation({
  donor,
  category,
  quantity,
  condition,
  pickupLocation,
  description,
  imageUrl,
}) {
  if (!donor?.userId) {
    throw new Error('You must be signed in as a donor to create a donation.');
  }
  const qty = validateFields({ category, quantity, condition, pickupLocation });
  const now = new Date().toISOString();

  const donation = {
    donationId: crypto.randomUUID(),
    donorId: donor.userId,
    donorName: donor.name,
    donorPhone: donor.phone || '',
    category,
    quantity: qty,
    availableQuantity: qty,
    allocatedQuantity: 0,
    condition,
    pickupLocation: pickupLocation.trim(),
    description: (description || '').trim(),
    imageUrl: imageUrl || null,
    status: 'Available',
    createdAt: now,
    updatedAt: now,
  };

  const all = readAll();
  writeAll([donation, ...all]);
  return donation;
}

export function updateDonation(
  donationId,
  donorId,
  { category, quantity, condition, pickupLocation, description, imageUrl }
) {
  const all = readAll();
  const index = all.findIndex((d) => d.donationId === donationId);
  if (index === -1) throw new Error('Donation not found.');

  const existing = all[index];
  if (existing.donorId !== donorId) {
    throw new Error('You can only edit your own donations.');
  }
  if (existing.status !== 'Available') {
    throw new Error('Only Available donations can be edited.');
  }

  const qty = validateFields({ category, quantity, condition, pickupLocation });
  const updated = {
    ...existing,
    category,
    quantity: qty,
    availableQuantity: qty,
    condition,
    pickupLocation: pickupLocation.trim(),
    description: (description || '').trim(),
    imageUrl: imageUrl !== undefined ? imageUrl : existing.imageUrl,
    updatedAt: new Date().toISOString(),
  };

  all[index] = updated;
  writeAll(all);
  return updated;
}

export function cancelDonation(donationId, donorId) {
  const all = readAll();
  const index = all.findIndex((d) => d.donationId === donationId);
  if (index === -1) throw new Error('Donation not found.');

  const existing = all[index];
  if (existing.donorId !== donorId) {
    throw new Error('You can only cancel your own donations.');
  }
  if (existing.status !== 'Available') {
    throw new Error('Only Available donations can be cancelled.');
  }

  const cancelled = {
    ...existing,
    status: 'Cancelled',
    availableQuantity: 0,
    updatedAt: new Date().toISOString(),
  };
  all[index] = cancelled;
  writeAll(all);
  return cancelled;
}
