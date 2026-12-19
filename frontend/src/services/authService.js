import { isLocalAuthMode } from '../config/env';

const USERS_KEY = 'warmconnect_local_users';
const SESSION_KEY = 'warmconnect_local_session';

export const VALID_ROLES = ['donor', 'ngo', 'volunteer'];

export const ROLE_LABELS = {
  donor: 'Donor',
  ngo: 'NGO / Recipient',
  volunteer: 'Volunteer',
};

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

function readLocalUsers() {
  try {
    const raw = localStorage.getItem(USERS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function writeLocalUsers(users) {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

function toPublicUser(record) {
  const { passwordHash, salt, ...publicUser } = record;
  return publicUser;
}

/**
 * Hash password with SHA-256 + per-user salt using Web Crypto API.
 * Note: This is strictly for the clearly marked Local Development Mode.
 * Production authentication uses Amazon Cognito (Phase 8).
 */
async function hashPassword(password, salt) {
  const encoder = new TextEncoder();
  const data = encoder.encode(`${salt}:${password}`);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function generateSalt() {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function requireLocalModeOrCognitoError() {
  if (!isLocalAuthMode()) {
    throw new Error(
      'Amazon Cognito integration will be connected in Phase 8. Set VITE_APP_MODE=local for local development.'
    );
  }
}

export function getAuthMode() {
  return isLocalAuthMode() ? 'local' : 'cognito';
}

export function getStoredSession() {
  if (!isLocalAuthMode()) return null;
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export async function registerUser({ name, email, password, phone, location, role }) {
  requireLocalModeOrCognitoError();

  const cleanName = (name || '').trim();
  const cleanEmail = (email || '').trim().toLowerCase();
  const cleanPhone = (phone || '').trim();
  const cleanLocation = (location || '').trim();
  const cleanRole = (role || '').trim().toLowerCase();

  if (!cleanName || !cleanEmail || !password || !cleanPhone || !cleanLocation || !cleanRole) {
    throw new Error('All fields are required.');
  }
  if (!EMAIL_RE.test(cleanEmail)) {
    throw new Error('Please enter a valid email address.');
  }
  if (password.length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }
  if (!VALID_ROLES.includes(cleanRole)) {
    throw new Error('Please select a valid role.');
  }

  const users = readLocalUsers();
  if (users.some((u) => u.email === cleanEmail)) {
    throw new Error('An account with this email already exists.');
  }

  const salt = generateSalt();
  const passwordHash = await hashPassword(password, salt);

  const newUser = {
    userId: crypto.randomUUID(),
    name: cleanName,
    email: cleanEmail,
    phone: cleanPhone,
    location: cleanLocation,
    role: cleanRole,
    salt,
    passwordHash,
    createdAt: new Date().toISOString(),
  };

  writeLocalUsers([...users, newUser]);

  const publicUser = toPublicUser(newUser);
  localStorage.setItem(SESSION_KEY, JSON.stringify(publicUser));
  return publicUser;
}

export async function loginUser({ email, password }) {
  requireLocalModeOrCognitoError();

  const cleanEmail = (email || '').trim().toLowerCase();
  if (!cleanEmail || !password) {
    throw new Error('Email and password are required.');
  }

  const users = readLocalUsers();
  const match = users.find((u) => u.email === cleanEmail);
  if (!match) {
    throw new Error('Invalid email or password.');
  }

  const candidateHash = await hashPassword(password, match.salt);
  if (candidateHash !== match.passwordHash) {
    throw new Error('Invalid email or password.');
  }

  const publicUser = toPublicUser(match);
  localStorage.setItem(SESSION_KEY, JSON.stringify(publicUser));
  return publicUser;
}

export function logoutUser() {
  localStorage.removeItem(SESSION_KEY);
}
