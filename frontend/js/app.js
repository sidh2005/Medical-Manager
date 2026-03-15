// public/js/app.js

import { state }                                      from './state.js';
import { logIn, logInAsGuest, signUp, runAssessment } from './api.js';
import { renderAssessmentResults, renderProducts,
         renderProductsLoading, renderProductsError,
         renderExercises }                            from './render.js';
import { renderNearMe }                               from './nearme.js';

// ─── Auth ─────────────────────────────────────────────────────────────────────

document.getElementById('guest-btn').addEventListener('click', async () => {
  try {
    const user = await logInAsGuest();
    state.uid = user.uid;
    sessionStorage.setItem('uid', user.uid);
    showApp();
  } catch (err) { showAuthError(err.message); }
});

document.getElementById('login-btn').addEventListener('click', async () => {
  const email    = document.getElementById('auth-email').value.trim();
  const password = document.getElementById('auth-password').value;
  if (!email || !password) return showAuthError('Email and password are required.');
  try {
    const user = await logIn(email, password);
    state.uid = user.uid;
    sessionStorage.setItem('uid', user.uid);
    showApp();
  } catch (err) { showAuthError(err.message); }
});

document.getElementById('signup-btn').addEventListener('click', async () => {
  const email    = document.getElementById('auth-email').value.trim();
  const password = document.getElementById('auth-password').value;
  const name     = document.getElementById('auth-name').value.trim();
  if (!email || !password) return showAuthError('Email and password are required.');
  try {
    const user = await signUp(email, password, name);
    state.uid = user.uid;
    sessionStorage.setItem('uid', user.uid);
    showApp();
  } catch (err) { showAuthError(err.message); }
});

function showAuthError(msg) {
  const el = document.getElementById('auth-error');
  el.textContent = msg; el.style.display = 'block';
}

function showApp() {
  document.getElementById('auth-screen').style.display   = 'none';
  document.getElementById('assess-section').style.display = 'block';
}

// ─── Wizard navigation ────────────────────────────────────────────────────────

function goToStep2() {
  if (!state.selectedKnee) return;
  document.getElementById('wizard-track').style.transform = 'translateX(-100%)';
  document.getElementById('pip-1').classList.remove('active');
  document.getElementById('pip-1').classList.add('done');
  document.getElementById('pip-1').textContent = '✓';
  document.getElementById('pip-2').classList.add('active');

  // Show badge on step 2 with selected knee
  const badge = document.getElementById('selected-knee-badge');
  document.getElementById('badge-knee-text').textContent =
    state.selectedKnee === 'left' ? 'Left Knee' : 'Right Knee';
  badge.style.display = 'inline-flex';
}

function goToStep1() {
  document.getElementById('wizard-track').style.transform = 'translateX(0)';
  document.getElementById('pip-1').classList.add('active');
  document.getElementById('pip-1').classList.remove('done');
  document.getElementById('pip-1').textContent = '1';
  document.getElementById('pip-2').classList.remove('active');
  document.getElementById('form-error').style.display = 'none';
}

// Expose to inline onclick handlers
window.goToStep2 = goToStep2;
window.goToStep1 = goToStep1;

// ─── Anatomy knee selection ───────────────────────────────────────────────────

function selectKnee(side) {
  state.selectedKnee = side;

  document.querySelectorAll('.knee-zone').forEach(z => z.classList.remove('selected'));
  document.getElementById(`zone-${side}`).classList.add('selected');

  // Pulse rings
  document.getElementById('pulse-left').style.display  = side === 'left'  ? 'block' : 'none';
  document.getElementById('pulse-right').style.display = side === 'right' ? 'block' : 'none';

  // Knee labels
  document.getElementById('label-left').classList.toggle('selected',  side === 'left');
  document.getElementById('label-right').classList.toggle('selected', side === 'right');

  // Hint + next button
  const hint = document.getElementById('anatomy-hint');
  hint.textContent = `${side === 'left' ? 'Left' : 'Right'} knee selected`;
  hint.classList.add('ready');
  document.getElementById('btn-next').classList.add('visible');
}

window.selectKnee = selectKnee;

// ─── Pain slider ↔ number input sync ─────────────────────────────────────────

const slider = document.getElementById('pain-slider');
const number = document.getElementById('pain-number');

slider.addEventListener('input', () => { number.value = slider.value; });

number.addEventListener('input', () => {
  let v = parseInt(number.value, 10);
  if (isNaN(v)) return;
  v = Math.min(10, Math.max(1, v));
  number.value = v;
  slider.value = v;
});

number.addEventListener('blur', () => {
  let v = parseInt(number.value, 10);
  if (isNaN(v) || v < 1) { number.value = 1; slider.value = 1; }
  if (v > 10)            { number.value = 10; slider.value = 10; }
});

// ─── Tabs ─────────────────────────────────────────────────────────────────────

function switchTab(id, btn) {
  document.querySelectorAll('.tab-pane').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  document.getElementById(`tab-${id}`).classList.add('active');
  btn.classList.add('active');
}

window.switchTab = switchTab;

// ─── Assessment submission ────────────────────────────────────────────────────

async function submitAssessment() {
  const mechanism = document.getElementById('mechanism-select').value;
  const when      = document.getElementById('when-input').value.trim();
  const symptoms  = document.getElementById('symptoms-textarea').value.trim();
  const painLevel = parseInt(number.value, 10);
  const extra     = document.getElementById('extra-textarea').value.trim();
  const errEl     = document.getElementById('form-error');
  errEl.style.display = 'none';

  // Validate mandatory fields
  const errs = [];
  if (!mechanism)          errs.push('Please select how the injury happened.');
  if (!when)               errs.push('Please describe when it started.');
  if (symptoms.length < 8) errs.push('Please describe your symptoms.');
  if (isNaN(painLevel) || painLevel < 1 || painLevel > 10)
                           errs.push('Pain level must be between 1 and 10.');
  if (errs.length) {
    errEl.style.display = 'block';
    errEl.textContent   = errs.join(' ');
    return;
  }

  // Build a single context string for the backend (matches original API contract)
  const context = [
    `Started: ${when}.`,
    `Symptoms: ${symptoms}.`,
    extra ? `Additional details: ${extra}.` : '',
  ].filter(Boolean).join(' ');

  const btn     = document.getElementById('assess-btn');
  const lbl     = document.getElementById('btn-label');
  const spinEl  = document.getElementById('btn-spinner');
  btn.disabled        = true;
  lbl.textContent     = 'Assessing…';
  spinEl.style.display = 'block';
  document.getElementById('results').style.display = 'none';
  renderProductsLoading();

  // Geolocation (non-blocking)
  let lat = null, lng = null;
  try {
    const pos = await new Promise((res, rej) =>
      navigator.geolocation.getCurrentPosition(res, rej, { timeout: 5000 })
    );
    lat = pos.coords.latitude;
    lng = pos.coords.longitude;
  } catch { /* location denied — server skips doctors */ }

  try {
    const { assessment, doctors, products, exercises } = await runAssessment({
      uid: state.uid,
      side: state.selectedKnee,
      context,
      mechanism,
      painLevel,
      lat,
      lng,
    });

    state.currentAssessment = assessment;
    renderAssessmentResults(assessment);
    renderProducts(products);
    renderNearMe(doctors, lat, lng, assessment);
    renderExercises(exercises);

  } catch (err) {
    errEl.style.display = 'block';
    errEl.textContent   = 'Assessment failed: ' + (err.message || 'Unexpected error.');
  } finally {
    btn.disabled        = false;
    lbl.textContent     = 'Run Assessment';
    spinEl.style.display = 'none';
    document.getElementById('results').style.display = 'block';
    document.getElementById('results').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

document.getElementById('assess-btn').addEventListener('click', submitAssessment);

// ─── Reset ────────────────────────────────────────────────────────────────────

function resetForm() {
  state.selectedKnee      = '';
  state.currentAssessment = null;

  // Reset wizard to step 1
  goToStep1();

  // Clear anatomy
  document.querySelectorAll('.knee-zone').forEach(z => z.classList.remove('selected'));
  document.getElementById('pulse-left').style.display  = 'none';
  document.getElementById('pulse-right').style.display = 'none';
  document.getElementById('label-left').classList.remove('selected');
  document.getElementById('label-right').classList.remove('selected');
  document.getElementById('anatomy-hint').textContent = 'Tap a knee to select it';
  document.getElementById('anatomy-hint').classList.remove('ready');
  document.getElementById('btn-next').classList.remove('visible');

  // Clear form fields
  document.getElementById('mechanism-select').value   = '';
  document.getElementById('when-input').value         = '';
  document.getElementById('symptoms-textarea').value  = '';
  document.getElementById('extra-textarea').value     = '';
  slider.value = 5; number.value = 5;

  // Hide results & badge
  document.getElementById('results').style.display           = 'none';
  document.getElementById('selected-knee-badge').style.display = 'none';
  document.getElementById('form-error').style.display         = 'none';

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

document.getElementById('reset-btn').addEventListener('click', resetForm);