// auth.js
import 'dotenv/config';
import { createUserProfile } from './elastic_users.js';

const BASE = 'https://identitytoolkit.googleapis.com/v1/accounts';

async function firebaseRequest(endpoint, body) {
  const API_KEY = process.env.FIREBASE_API_KEY; // ← moved inside the function

  const res = await fetch(`${BASE}:${endpoint}?key=${API_KEY}`, {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify({ ...body, returnSecureToken: true })
  });

  const data = await res.json();

  if (!res.ok) {
    const code = data?.error?.message ?? 'UNKNOWN_ERROR';
    throw new AuthError(code);
  }

  return data;
}
// ─── Sign up ──────────────────────────────────────────────────────────────────

export async function signUp(email, password, name) {
  const data = await firebaseRequest('signUp', { email, password });

  // Save profile to Elasticsearch
  await createUserProfile({
    uid:       data.localId,
    email:     data.email,
    name,
    createdAt: new Date().toISOString(),
    isGuest:   false
  });

  return {
    uid:          data.localId,
    email:        data.email,
    idToken:      data.idToken,
    refreshToken: data.refreshToken
  };
}

// ─── Log in ───────────────────────────────────────────────────────────────────

export async function logIn(email, password) {
  const data = await firebaseRequest('signInWithPassword', { email, password });

  return {
    uid:          data.localId,
    email:        data.email,
    idToken:      data.idToken,
    refreshToken: data.refreshToken
  };
}

// ─── Guest login ──────────────────────────────────────────────────────────────

export async function logInAsGuest() {
  const data = await firebaseRequest('signUp', {}); // no email/password = anonymous

  await createUserProfile({
    uid:       data.localId,
    email:     null,
    name:      'Guest',
    createdAt: new Date().toISOString(),
    isGuest:   true
  });

  return {
    uid:          data.localId,
    idToken:      data.idToken,
    refreshToken: data.refreshToken
  };
}

// ─── Refresh token (call this when idToken expires after 1 hour) ──────────────

export async function refreshToken(refreshToken) {
  const res = await fetch(
    `https://securetoken.googleapis.com/v1/token?key=${API_KEY}`,
    {
      method:  'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body:    `grant_type=refresh_token&refresh_token=${refreshToken}`
    }
  );

  const data = await res.json();
  if (!res.ok) throw new AuthError(data?.error?.message ?? 'TOKEN_REFRESH_FAILED');

  return {
    idToken:      data.id_token,
    refreshToken: data.refresh_token,
    uid:          data.user_id
  };
}

// ─── Error class ──────────────────────────────────────────────────────────────

export class AuthError extends Error {
  constructor(code) {
    // Map Firebase error codes to human readable messages
    const messages = {
      EMAIL_EXISTS:             'An account with this email already exists.',
      EMAIL_NOT_FOUND:          'No account found with this email.',
      INVALID_PASSWORD:         'Incorrect password.',
      INVALID_LOGIN_CREDENTIALS:'Incorrect email or password.',
      WEAK_PASSWORD:            'Password must be at least 6 characters.',
      TOO_MANY_ATTEMPTS_TRY_LATER: 'Too many attempts. Please try again later.',
      OPERATION_NOT_ALLOWED:    'This sign-in method is not enabled.',
    };

    super(messages[code] ?? `Auth error: ${code}`);
    this.name = 'AuthError';
    this.code = code;
  }
}
