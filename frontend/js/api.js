// public/js/api.js
// ─── API client ───────────────────────────────────────────────────────────────
// All calls go through the Express server. API keys never touch the browser.

const BASE = '';  // same origin; change to 'http://localhost:3000' for cross-origin dev

async function post(path, body) {
  const res  = await fetch(`${BASE}${path}`, {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `Server error ${res.status}`);
  return data;
}

async function get(path) {
  const res  = await fetch(`${BASE}${path}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `Server error ${res.status}`);
  return data;
}

// ─── Auth ─────────────────────────────────────────────────────────────────────

export async function signUp(email, password, name) {
  return post('/auth/signup', { email, password, name });
}

export async function logIn(email, password) {
  return post('/auth/login', { email, password });
}

export async function logInAsGuest() {
  return post('/auth/guest', {});
}

// ─── Assessment ───────────────────────────────────────────────────────────────
// Single call returns { assessment, doctors, products, exercises }
// lat/lng are optional — omit if geolocation not available

export async function runAssessment({ uid, side, context, mechanism, painLevel, lat, lng }) {
  return post('/assess', { uid, side, context, mechanism, painLevel, lat, lng });
}

// ─── History ──────────────────────────────────────────────────────────────────

export async function getHistory(uid) {
  return get(`/history/${uid}`);
}