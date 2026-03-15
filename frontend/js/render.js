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

// ─── Red flags list ───────────────────────────────────────────────────────────

export function renderRedFlags(items) {
  document.getElementById('tab-red-flags').innerHTML = `
    <div style="display:flex;flex-direction:column;gap:10px;">
      ${items.map(i => `
        <div style="display:flex;gap:12px;align-items:flex-start;padding:12px 14px;background:rgba(214,50,50,.08);border:1px solid rgba(214,50,50,.2);border-radius:8px;color:#e07070;font-size:13px;line-height:1.6;">
          <span style="font-size:16px;line-height:1;flex-shrink:0;margin-top:1px;">🚩</span>
          <span>${i}</span>
        </div>`).join('')}
    </div>`;
}

// ─── Immediate care list ───────────────────────────────────────────────────────

export function renderImmediateCare(items) {
  const icons = ['🧊', '🩹', '🛏️', '💊', '📏', '🚫', '✅', '⏱️'];
  document.getElementById('tab-immediate').innerHTML = `
    <div style="display:flex;flex-direction:column;gap:10px;">
      ${items.map((item, i) => `
        <div style="display:flex;gap:14px;align-items:flex-start;padding:14px 16px;background:var(--surface2);border:1px solid var(--border2);border-radius:8px;">
          <span style="font-size:20px;line-height:1;flex-shrink:0;margin-top:1px;">${icons[i % icons.length]}</span>
          <div>
            <div style="font-size:13px;color:var(--text);line-height:1.6;">${item}</div>
          </div>
        </div>`).join('')}
    </div>`;
}

// ─── Generic bullet list (kept for any other uses) ─────────────────────────────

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
  renderRedFlags(result.redFlags);
  renderImmediateCare(result.immediateCare);
  renderNextSteps(result.nextSteps);
  document.getElementById('result-disclaimer').textContent = result.disclaimer;

  const resultsEl = document.getElementById('results');
  resultsEl.style.display = 'block';
  resultsEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ─── Exercises ────────────────────────────────────────────────────────────────

const TYPE_STYLES = {
  stretching:      { color: '#60a0d0', bg: 'rgba(96,160,208,.12)',  label: 'Stretch'   },
  strength:        { color: '#80c070', bg: 'rgba(128,192,112,.12)', label: 'Strength'  },
  cardio:          { color: '#d08060', bg: 'rgba(208,128,96,.12)',  label: 'Cardio'    },
  plyometrics:     { color: '#c070d0', bg: 'rgba(192,112,208,.12)', label: 'Plyo'      },
  powerlifting:    { color: '#d0c060', bg: 'rgba(208,192,96,.12)',  label: 'Power'     },
  olympic_weightlifting: { color: '#a070d0', bg: 'rgba(160,112,208,.12)', label: 'Olympic' },
};

const DIFFICULTY_STYLES = {
  beginner:     { color: '#60c080', bg: 'rgba(96,192,128,.12)', label: 'Beginner'     },
  intermediate: { color: '#c8a020', bg: 'rgba(200,160,32,.12)', label: 'Intermediate' },
  expert:       { color: '#d06040', bg: 'rgba(208,96,64,.12)',  label: 'Expert'       },
};

const MUSCLE_LABELS = {
  quadriceps: 'Quadriceps', hamstrings: 'Hamstrings',
  calves: 'Calves', glutes: 'Glutes',
  adductors: 'Inner Thigh', abductors: 'Outer Hip',
};

export function renderExercises(plan) {
  const el = document.getElementById('tab-exercises');
  if (!el) return;

  if (!plan || plan.exercises.length === 0) {
    el.innerHTML = `
      <div style="padding:20px;background:rgba(214,98,42,.1);border:1px solid rgba(214,98,42,.25);border-radius:8px;font-size:13px;color:#e8855a;line-height:1.6;">
        ⚠️ ${plan?.safetyNote ?? 'No exercises recommended at this urgency level.'}
      </div>`;
    return;
  }

  const safetyHTML = `
    <div style="margin-bottom:20px;padding:12px 16px;background:rgba(77,159,255,.08);border:1px solid rgba(77,159,255,.2);border-radius:8px;font-size:12px;color:var(--text2);line-height:1.6;">
      💡 ${plan.safetyNote}
    </div>`;

  const cardsHTML = plan.exercises.map(ex => {
    const typeStyle = TYPE_STYLES[ex.type]       || { color: 'var(--text3)', label: ex.type };
    const diffStyle = DIFFICULTY_STYLES[ex.difficulty] || { color: 'var(--text3)', label: ex.difficulty };
    const muscle    = MUSCLE_LABELS[ex.muscle] ?? ex.muscle;

    const videoHTML = ex.video ? `
      <a href="${ex.video.watchUrl}" target="_blank" rel="noopener"
         style="display:block;margin-top:14px;border-radius:8px;overflow:hidden;position:relative;text-decoration:none;">
        <img src="${ex.video.thumbnail}" alt="${ex.video.title ?? ex.name}"
             style="width:100%;display:block;border-radius:8px;opacity:.85;" loading="lazy" />
        <div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;">
          <div style="width:44px;height:44px;border-radius:50%;background:rgba(0,0,0,.65);display:flex;align-items:center;justify-content:center;">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="white"><path d="M6 4l6 4-6 4V4z"/></svg>
          </div>
        </div>
        ${ex.video.title ? `<div style="position:absolute;bottom:0;left:0;right:0;padding:8px 10px;background:linear-gradient(transparent,rgba(0,0,0,.7));font-size:10px;color:#fff;border-radius:0 0 8px 8px;line-height:1.4;">${ex.video.title}</div>` : ''}
      </a>` : '';

    return `
      <div style="background:var(--surface2);border:1px solid var(--border2);border-radius:8px;padding:18px;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;margin-bottom:10px;">
          <div style="font-size:13px;font-weight:600;color:var(--text);font-family:var(--font-head);">${ex.name}</div>
          <div style="display:flex;gap:5px;flex-shrink:0;">
            <span style="font-size:10px;padding:2px 7px;border-radius:20px;background:${typeStyle.bg};color:${typeStyle.color};">${typeStyle.label}</span>
            <span style="font-size:10px;padding:2px 7px;border-radius:20px;background:${diffStyle.bg};color:${diffStyle.color};">${diffStyle.label}</span>
          </div>
        </div>
        <div style="display:flex;gap:12px;margin-bottom:12px;">
          <span style="font-size:11px;color:var(--text3);">🎯 ${muscle}</span>
          ${ex.equipment && ex.equipment !== 'undefined' ? `<span style="font-size:11px;color:var(--text3);">🏋️ ${ex.equipment}</span>` : ''}
        </div>
        <div style="font-size:12px;color:var(--text2);line-height:1.65;border-top:1px solid var(--border);padding-top:12px;">${ex.instructions}</div>
        ${videoHTML}
      </div>`;
  }).join('');

  el.innerHTML = safetyHTML + `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:14px;">${cardsHTML}</div>`;
}