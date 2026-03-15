// public/js/nearme.js
// ─── Near Me tab ──────────────────────────────────────────────────────────────
// Renders the doctors array returned directly from POST /assess.
// No fetch needed here — the server already called doctor_map.js.

export function renderNearMe(doctors, lat, lng, assessment) {
  const el = document.getElementById('near-me-content');

  if (doctors && doctors.length > 0) {
    el.innerHTML = renderPlaces(doctors, assessment.urgency, lat, lng);
    return;
  }

  // No Places results — show fallback Maps links (still useful)
  if (lat && lng) {
    el.innerHTML = fallbackHTML(assessment, lat, lng);
  } else {
    el.innerHTML = `
      <div class="near-me-state">
        Location not available — enable location permissions and try again.
      </div>`;
  }
}

// ─── Provider cards ───────────────────────────────────────────────────────────

function renderPlaces(places, urgency, lat, lng) {
  const cards = places.map(p => `
    <div class="place-card">
      <div class="place-name">${p.name}</div>
      <div class="place-addr">${p.address}</div>
      ${p.phone && p.phone !== 'No phone listed' ? `<div class="place-row">📞 ${p.phone}</div>` : ''}
      <div class="place-row">
        ${p.rating ? `⭐ ${p.rating}` : ''}
        ${p.openNow === true  ? '<span class="open-pill open">Open now</span>'   : ''}
        ${p.openNow === false ? '<span class="open-pill closed">Closed</span>'   : ''}
      </div>
      ${p.mapsUrl ? `<a class="maps-btn" href="${p.mapsUrl}" target="_blank" rel="noopener">📍 View on Maps</a>` : ''}
    </div>
  `).join('');

  return `
    <div style="margin-bottom:20px;">
      <p style="font-size:13px;color:var(--text2);margin-bottom:16px;">
        Nearby providers for your <strong>${urgency}</strong> assessment.
      </p>
      <div class="places-grid">${cards}</div>
    </div>
    ${lat && lng ? quickLinksHTML(lat, lng) : ''}`;
}

// ─── Fallback Maps links ──────────────────────────────────────────────────────

function fallbackHTML(assessment, lat, lng) {
  const urgency = assessment.urgency;
  let primaryQuery = 'general practitioner GP clinic near me';
  if (urgency === 'emergency')                                    primaryQuery = 'emergency department hospital near me';
  else if (urgency === 'urgent')                                  primaryQuery = 'orthopedic specialist near me';
  else if (assessment.nextSteps?.some(s => s.type === 'physio')) primaryQuery = 'physiotherapist near me';

  const mapsUrl = `https://www.google.com/maps/search/${encodeURIComponent(primaryQuery)}/@${lat},${lng},14z`;

  return `
    <div style="padding:16px 0;">
      <p style="font-size:13px;color:var(--text2);margin-bottom:16px;">
        Based on your <strong>${urgency}</strong> assessment:
      </p>
      <a href="${mapsUrl}" target="_blank" rel="noopener" class="btn-maps-primary">
        📍 Open Google Maps near you
      </a>
      ${quickLinksHTML(lat, lng)}
    </div>`;
}

function quickLinksHTML(lat, lng) {
  const links = [
    { label: 'Emergency Dept',      query: 'emergency department'      },
    { label: 'Orthopaedic Surgeon', query: 'orthopedic surgeon'        },
    { label: 'Physiotherapist',     query: 'physiotherapist'           },
    { label: 'GP Clinic',           query: 'GP clinic'                 },
    { label: 'Medical Imaging',     query: 'medical imaging radiology' },
  ];

  return `
    <div style="margin-top:20px;">
      <div style="font-size:10px;letter-spacing:.12em;text-transform:uppercase;color:var(--text3);margin-bottom:12px;">
        Quick search links
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:8px;">
        ${links.map(({ label, query }) => {
          const url = `https://www.google.com/maps/search/${encodeURIComponent(query)}/@${lat},${lng},13z`;
          return `<a href="${url}" target="_blank" rel="noopener" class="shop-link">${label}</a>`;
        }).join('')}
      </div>
    </div>`;
}