// js/render.js
// ─── DOM rendering helpers ────────────────────────────────────────────────────
// Pure functions — each receives data and writes to the DOM.

import { URGENCY_CONFIG, STEP_ICONS } from './state.js';

// ─── Urgency banner ───────────────────────────────────────────────────────────

export function renderUrgency(urgency) {
  const u  = URGENCY_CONFIG[urgency] || URGENCY_CONFIG.routine;
  const el = document.getElementById('urgency-banner');
  el.style.background   = u.bg;
  el.style.borderColor  = u.borderColor;
  el.style.color        = u.color;
  el.innerHTML = `
    <span class="u-icon">${u.icon}</span>
    <div>
      <div class="u-label">${u.label}</div>
      <div class="u-sub">${u.sub}</div>
    </div>
  `;
}

// ─── Possible causes ──────────────────────────────────────────────────────────

export function renderCauses(causes) {
  document.getElementById('result-causes').innerHTML = causes.map(c => `
    <div class="cause-row">
      <div>
        <div class="cause-name">${c.label}</div>
        <div class="cause-note">${c.note}</div>
      </div>
      <span class="likelihood-badge lh-${c.likelihood}">${c.likelihood}</span>
    </div>
  `).join('');
}

// ─── Generic bullet list ──────────────────────────────────────────────────────

export function renderList(items, containerId) {
  document.getElementById(containerId).innerHTML =
    `<ul class="bullet-list">${items.map(i => `<li>${i}</li>`).join('')}</ul>`;
}

// ─── Next steps ───────────────────────────────────────────────────────────────

export function renderNextSteps(steps) {
  document.getElementById('tab-next-steps').innerHTML =
    `<div class="steps-grid">${steps.map(s => `
      <div class="step-card">
        <span class="step-icon">${STEP_ICONS[s.type] || '📋'}</span>
        <div>
          <div class="step-title">${s.title}</div>
          <div class="step-desc">${s.description}</div>
        </div>
      </div>
    `).join('')}</div>`;
}

// ─── Products ─────────────────────────────────────────────────────────────────

export function renderProducts(data) {
  const el = document.getElementById('products-content');
  let html = '';

  if (data.doctorFirstNote) {
    html += `<div class="doc-first">⚠️ ${data.doctorFirstNote}</div>`;
  }

  for (const cat of data.categories) {
    html += `
      <div class="category-section">
        <div class="cat-header">
          <span class="cat-icon">${cat.icon}</span>
          <span class="cat-title">${cat.label}</span>
        </div>
        <div class="products-grid">
          ${cat.products.map(p => {
            const q = encodeURIComponent(p.searchQuery);
            return `
              <div class="product-card">
                <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
                  <div class="product-name">${p.name}</div>
                  <span class="cost-badge">${p.estimatedCost}</span>
                </div>
                <div class="product-why">${p.whyRecommended}</div>
                <div class="product-detail"><span>How to use:</span>${p.howToUse}</div>
                <div class="product-detail"><span>Cautions:</span>${p.cautions}</div>
                <div class="product-links">
                  <a class="shop-link" href="https://www.chemistwarehouse.com.au/search?q=${q}" target="_blank" rel="noopener">Chemist Warehouse</a>
                  <a class="shop-link" href="https://www.priceline.com.au/search?q=${q}" target="_blank" rel="noopener">Priceline</a>
                  <a class="shop-link" href="https://www.amazon.com.au/s?k=${q}" target="_blank" rel="noopener">Amazon AU</a>
                </div>
              </div>`;
          }).join('')}
        </div>
      </div>`;
  }

  html += `<p style="font-size:11px;color:var(--text3);margin-top:12px;">${data.disclaimer}</p>`;
  el.innerHTML = html;
}

// ─── Products loading / error states ─────────────────────────────────────────

export function renderProductsLoading() {
  document.getElementById('products-content').innerHTML =
    `<div class="near-me-state">Loading product recommendations…</div>`;
}

export function renderProductsError() {
  document.getElementById('products-content').innerHTML =
    `<div class="near-me-state" style="color:var(--urgent);">Could not load product recommendations.</div>`;
}

// ─── Full assessment results ──────────────────────────────────────────────────

export function renderAssessmentResults(result) {
  renderUrgency(result.urgency);
  document.getElementById('result-summary').textContent = result.summary;
  renderCauses(result.possibleCauses);
  renderList(result.redFlags,     'tab-red-flags');
  renderList(result.immediateCare,'tab-immediate');
  renderNextSteps(result.nextSteps);
  document.getElementById('result-disclaimer').textContent = result.disclaimer;

  const resultsEl = document.getElementById('results');
  resultsEl.style.display = 'block';
  resultsEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
}