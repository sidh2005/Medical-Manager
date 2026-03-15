/**
 * OrthoAssist — Product Recommendation Module
 * Takes the output from knee-assessment.js and generates
 * OTC medication, device, and aid recommendations with
 * Google Shopping links and usage instructions.
 *
 * Usage:
 *   import { getProductRecommendations, formatProductReport } from './ortho-products.js';
 *
 *   const result = await assessKneePain({ ... }); // from main module
 *   const products = await getProductRecommendations({
 *     apiKey: process.env.GEMINI_API_KEY,
 *     assessment: result,
 *     side: 'left',   // pass through from original input
 *   });
 *   console.log(formatProductReport(products));
 */

// ─── Configuration ────────────────────────────────────────────────────────────

const MODEL     = 'gemini-2.5-flash-lite';
const MAX_TOKENS = 1500;

// ─── System prompt ────────────────────────────────────────────────────────────

const PRODUCT_SYSTEM_PROMPT = `
You are OrthoAssist's product guidance assistant.
Given a clinical knee assessment, you recommend ONLY over-the-counter (OTC) products
that are freely available without prescription — medications, supports, braces, heat/ice
therapy devices, and topical aids.

Rules:
- Recommend only genuine, widely available OTC products by generic name (e.g. "ibuprofen 200mg tablets", "neoprene knee sleeve").
- Never recommend prescription-only medications or treatments.
- Group products into categories: pain_relief, topical, support_device, thermal_therapy, mobility_aid.
- For each product include: a clear usage note, when NOT to use it (contraindications), and dosage/application details where relevant.
- Tailor recommendations to the urgency level — emergency/urgent cases get minimal product advice and a strong "see a doctor first" note.
- Always include a disclaimer.
- Respond ONLY in the exact JSON schema provided.
`.trim();

// ─── Prompt builder ───────────────────────────────────────────────────────────

/**
 * Builds the product recommendation prompt from an assessment result.
 *
 * @param {import('./knee-assessment.js').AssessmentResult} assessment
 * @param {'left'|'right'} side
 * @returns {string}
 */
function buildProductPrompt(assessment, side) {
  const causeLabels = assessment.possibleCauses
    .map(c => `${c.label} (${c.likelihood} likelihood)`)
    .join(', ');

  const immediateCare = assessment.immediateCare.join('; ');

  return `
A patient has received the following OrthoAssist knee assessment for their ${side} knee.

--- Assessment Summary ---
Urgency        : ${assessment.urgency} — ${assessment.urgencyLabel}
Summary        : ${assessment.summary}
Possible causes: ${causeLabels}
Immediate care : ${immediateCare}
Red flags      : ${assessment.redFlags.join('; ')}

--- Task ---
Based on this assessment, recommend appropriate OTC products the patient can safely use
while awaiting or in addition to professional care.

Return ONLY a valid JSON object matching this schema exactly:

{
  "doctorFirstNote": "String — shown prominently. Empty string if urgency is routine/soon.",
  "categories": [
    {
      "id": "pain_relief" | "topical" | "support_device" | "thermal_therapy" | "mobility_aid",
      "label": "Human-readable category name",
      "icon": "💊" | "🧴" | "🦵" | "🧊" | "🦯",
      "products": [
        {
          "name": "Generic product name (e.g. Ibuprofen 200mg tablets)",
          "searchQuery": "Short 3-5 word Google Shopping search query for this exact product",
          "whyRecommended": "One sentence linking this product to the assessment findings.",
          "howToUse": "Clear, specific instructions: dose, frequency, duration, application method.",
          "cautions": "Who should NOT use this and key warnings.",
          "estimatedCost": "low ($2–$10)" | "moderate ($10–$40)" | "higher ($40+)"
        }
      ]
    }
  ],
  "disclaimer": "These product suggestions are for general informational purposes only and do not constitute medical advice. Consult a pharmacist or doctor before use, especially if you take other medications or have underlying health conditions."
}

Include only categories relevant to this specific assessment (2–4 categories, 1–3 products each).
Do not include any text, markdown, or commentary outside the JSON object.
`.trim();
}

// ─── Google Shopping link builder ─────────────────────────────────────────────

/**
 * Builds a Google Shopping search URL from a product search query.
 * No API key needed — this is a plain search URL.
 *
 * @param {string} searchQuery
 * @returns {string}
 */
export function buildShoppingLink(searchQuery) {
  const encoded = encodeURIComponent(searchQuery);
  return `https://www.google.com/search?q=${encoded}&tbm=shop`;
}

/**
 * Builds an Amazon search URL as a backup (no affiliate tag, free).
 *
 * @param {string} searchQuery
 * @returns {string}
 */
export function buildAmazonLink(searchQuery) {
  const encoded = encodeURIComponent(searchQuery);
  return `https://www.amazon.com.au/s?k=${encoded}`;
}

export function buildChemistWarehouseLink(searchQuery) {
  const encoded = encodeURIComponent(searchQuery);
  return `https://www.chemistwarehouse.com.au/search?q=${encoded}`;
}

export function buildPricelineLink(searchQuery) {
  const encoded = encodeURIComponent(searchQuery);
  return `https://www.priceline.com.au/search?q=${encoded}`;
}

// ─── Core API call ────────────────────────────────────────────────────────────

/**
 * Calls Gemini to generate product recommendations.
 *
 * @param {string} apiKey
 * @param {string} userPrompt
 * @returns {Promise<Object>}
 */
async function callGeminiForProducts(apiKey, userPrompt) {
  let response;

  try {
    response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: PRODUCT_SYSTEM_PROMPT }] },
          contents:           [{ parts: [{ text: userPrompt }] }],
          generationConfig:   { maxOutputTokens: MAX_TOKENS },
        }),
      }
    );
  } catch (networkErr) {
    throw new ProductError('network', 'Network request failed. Check your connection.', networkErr);
  }

  if (!response.ok) {
    const errBody = await response.json().catch(() => ({}));
    const msg = errBody?.error?.message || `HTTP ${response.status}`;
    if (response.status === 403) throw new ProductError('auth',      'Invalid or unauthorised API key.', msg);
    if (response.status === 429) throw new ProductError('rateLimit', 'Rate limit reached. Please wait.', msg);
    if (response.status >= 500)  throw new ProductError('server',    'Gemini server error. Try again.', msg);
    throw new ProductError('api', msg, errBody);
  }

  const data    = await response.json();
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';

  if (!rawText) throw new ProductError('empty', 'No content returned from the model.', data);

  const cleaned = rawText
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    throw new ProductError('parse', 'Model returned invalid JSON.', rawText);
  }
}

// ─── Post-processing: attach links ───────────────────────────────────────────

/**
 * Walks the raw Gemini response and attaches Google Shopping + Amazon links
 * to each product using its `searchQuery` field.
 *
 * @param {Object} raw - Parsed Gemini JSON response
 * @returns {ProductRecommendationResult}
 */
function attachLinks(raw) {
  const categories = (raw.categories ?? []).map(cat => ({
    ...cat,
    products: (cat.products ?? []).map(product => ({
      ...product,
      googleShoppingUrl:   buildShoppingLink(product.searchQuery),
      amazonUrl:           buildAmazonLink(product.searchQuery),
      chemistWarehouseUrl: buildChemistWarehouseLink(product.searchQuery),
      pricelineUrl:        buildPricelineLink(product.searchQuery),
    })),
  }));

  return {
    doctorFirstNote: raw.doctorFirstNote ?? '',
    categories,
    disclaimer: raw.disclaimer ?? '',
  };
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Main entry point. Takes an assessment result and returns product recommendations
 * with pre-built shopping links.
 *
 * @param {Object} params
 * @param {string} params.apiKey                  - Gemini API key (same one as main module)
 * @param {import('./knee-assessment.js').AssessmentResult} params.assessment
 * @param {'left'|'right'} params.side            - Which knee (pass through from original input)
 *
 * @returns {Promise<ProductRecommendationResult>}
 *
 * @example
 * const products = await getProductRecommendations({
 *   apiKey:     process.env.GEMINI_API_KEY,
 *   assessment: result,        // result from assessKneePain()
 *   side:       'left',
 * });
 */
export async function getProductRecommendations({ apiKey, assessment, side }) {
  if (!apiKey)    throw new ProductError('config', 'apiKey is required.');
  if (!assessment) throw new ProductError('config', 'assessment is required.');
  if (!side || !['left', 'right'].includes(side)) {
    throw new ProductError('config', 'side must be "left" or "right".');
  }

  const prompt = buildProductPrompt(assessment, side);
  const raw    = await callGeminiForProducts(apiKey, prompt);
  return attachLinks(raw);
}

// ─── Plain text formatter ─────────────────────────────────────────────────────

/**
 * Renders a plain-text version of product recommendations.
 * Useful for CLI output or logging.
 *
 * @param {ProductRecommendationResult} products
 * @returns {string}
 */
export function formatProductReport(products) {
  const lines = ['ORTHOASSIST — PRODUCT RECOMMENDATIONS', ''];

  if (products.doctorFirstNote) {
    lines.push('⚠  ' + products.doctorFirstNote, '');
  }

  for (const cat of products.categories) {
    lines.push(`── ${cat.label.toUpperCase()} ──`);

    for (const p of cat.products) {
      lines.push(
        '',
        `  ${p.name}`,
        `  Why: ${p.whyRecommended}`,
        `  How to use: ${p.howToUse}`,
        `  Cautions: ${p.cautions}`,
        `  Cost: ${p.estimatedCost}`,
        `  Shop (Google):            ${p.googleShoppingUrl}`,
        `  Shop (Amazon AU):         ${p.amazonUrl}`,
        `  Shop (Chemist Warehouse): ${p.chemistWarehouseUrl}`,
        `  Shop (Priceline):         ${p.pricelineUrl}`,
      );
    }

    lines.push('');
  }

  lines.push(products.disclaimer);
  return lines.join('\n');
}

// ─── Custom error class ───────────────────────────────────────────────────────

export class ProductError extends Error {
  /**
   * @param {'config'|'network'|'auth'|'rateLimit'|'server'|'api'|'empty'|'parse'} code
   * @param {string} message
   * @param {*} [detail]
   */
  constructor(code, message, detail = null) {
    super(message);
    this.name   = 'ProductError';
    this.code   = code;
    this.detail = detail;
  }
}

// ─── Category metadata (for UI use) ──────────────────────────────────────────

export const CATEGORY_META = {
  pain_relief:    { icon: '💊', color: '#4a90a4', label: 'Pain relief'      },
  topical:        { icon: '🧴', color: '#7b9e87', label: 'Topical treatments' },
  support_device: { icon: '🦵', color: '#9b7fa0', label: 'Supports & braces' },
  thermal_therapy:{ icon: '🧊', color: '#5b8fc7', label: 'Heat & ice therapy' },
  mobility_aid:   { icon: '🦯', color: '#b08855', label: 'Mobility aids'     },
};

// ─── JSDoc types ──────────────────────────────────────────────────────────────

/**
 * @typedef {Object} RecommendedProduct
 * @property {string} name
 * @property {string} searchQuery
 * @property {string} whyRecommended
 * @property {string} howToUse
 * @property {string} cautions
 * @property {string} estimatedCost
 * @property {string} googleShoppingUrl
 * @property {string} amazonUrl
 */

/**
 * @typedef {Object} ProductCategory
 * @property {string} id
 * @property {string} label
 * @property {string} icon
 * @property {RecommendedProduct[]} products
 */

/**
 * @typedef {Object} ProductRecommendationResult
 * @property {string} doctorFirstNote
 * @property {ProductCategory[]} categories
 * @property {string} disclaimer
 */


// ─── CLI demo (run this file directly to test) ───────────────────────────────
// node ortho-products.js
//
// Requires a prior assessment result. For a quick standalone test, paste a
// mock assessment object into `mockAssessment` below and run:
//   GEMINI_API_KEY=your_key node ortho-products.js

/*
import 'dotenv/config';

const mockAssessment = {
  urgency:      'urgent',
  urgencyLabel: 'Urgent — today if possible',
  isEmergency:  false,
  summary:      'Moderate-to-severe left knee pain following running trip and twist, suggesting significant acute soft-tissue injury.',
  possibleCauses: [
    { label: 'Meniscal Tear',                       likelihood: 'high',     note: 'Sudden twisting during running is a common mechanism.' },
    { label: 'Ligament Sprain (ACL/MCL)',            likelihood: 'moderate', note: 'Twist and fall can cause ligamentous injury.'           },
    { label: 'Patellofemoral Pain Syndrome Flare-up',likelihood: 'low',      note: 'Less likely with acute twist.'                          },
  ],
  redFlags:       ['Significant swelling or inability to bear weight', 'Knee locking or giving way sensation'],
  immediateCare:  ['Rest the knee and avoid aggravating activities', 'Apply ice packs to reduce swelling', 'Consider OTC pain relief if tolerated'],
  nextSteps: [],
  disclaimer: 'This assessment is for informational purposes only.',
};

if (process.env.GEMINI_API_KEY) {
  const products = await getProductRecommendations({
    apiKey:     process.env.GEMINI_API_KEY,
    assessment: mockAssessment,
    side:       'left',
  });

  console.log('\n' + formatProductReport(products));
} else {
  console.log('Set GEMINI_API_KEY in your .env to run the CLI demo.');
}
**/