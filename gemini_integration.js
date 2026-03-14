/**
 * OrthoAssist — Gemini API Integration
 * Knee Pain Assessment Module
 */

import 'dotenv/config';
import * as readline from 'readline';

// ─── Configuration ───────────────────────────────────────────────────────────

const MODEL = 'gemini-2.5-flash-lite';
const MAX_TOKENS = 1200;

// ─── System prompt ───────────────────────────────────────────────────────────

const SYSTEM_PROMPT = `
You are OrthoAssist, a clinical orthopaedic triage assistant specialising in knee injuries.
Your role is to provide structured, evidence-based preliminary assessments.

Rules:
- Always respond in the exact JSON schema provided — no prose outside the schema.
- Never diagnose. Frame findings as "possible" or "may indicate".
- Always include a disclaimer that this is not a substitute for professional medical advice.
- Pain level context: 1–3 mild, 4–6 moderate, 7–9 severe, 10 emergency.
- If pain ≥ 8 or red flags are critical, set urgency to "emergency".
- Be concise: 2–4 points per array field.
`.trim();

// ─── Prompt builder ──────────────────────────────────────────────────────────

/**
 * Builds the structured user prompt sent to the model.
 * @param {Object} params
 * @param {'left'|'right'} params.side        - Which knee
 * @param {string}         params.context     - Free-text injury context
 * @param {string}         params.mechanism   - Mechanism of injury (dropdown value)
 * @param {number}         params.painLevel   - 1–10
 * @returns {string}
 */
function buildPrompt({ side, context, mechanism, painLevel }) {
  return `
Patient reports ${side} knee pain.

--- Input ---
Injury context   : ${context}
Mechanism        : ${mechanism}
Pain level       : ${painLevel} / 10

--- Required output ---
Return ONLY a valid JSON object matching this schema exactly:

{
  "urgency": "routine" | "soon" | "urgent" | "emergency",
  "summary": "One sentence clinical summary of the presentation.",
  "possibleCauses": [
    { "label": "Condition name", "likelihood": "high" | "moderate" | "low", "note": "Brief rationale." }
  ],
  "redFlags": [
    "String describing a red flag symptom to watch for"
  ],
  "immediateCare": [
    "String — specific actionable immediate care instruction"
  ],
  "nextSteps": [
    {
      "title": "Short action title (3–5 words)",
      "description": "One sentence describing the step.",
      "type": "doctor" | "physio" | "imaging" | "rest" | "emergency"
    }
  ],
  "disclaimer": "This assessment is for informational purposes only and does not constitute medical advice. Please consult a qualified healthcare professional."
}

Do not include any text, markdown, or commentary outside the JSON object.
`.trim();
}

// ─── Core API call ───────────────────────────────────────────────────────────

/**
 * Sends a single assessment request to the Gemini API.
 *
 * @param {string} apiKey     // gemini-key
 * @param {string} userPrompt
 * @returns {Promise<Object>} - Parsed JSON assessment object
 * @throws {AssessmentError}
 */
async function callGeminiAPI(apiKey, userPrompt) {
  let response;

  try {
    response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${apiKey}`, // gemini-key
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: SYSTEM_PROMPT }] },
          contents: [{ parts: [{ text: userPrompt }] }],
          generationConfig: { maxOutputTokens: MAX_TOKENS },
        }),
      }
    );
  } catch (networkErr) {
    throw new AssessmentError('network', 'Network request failed. Check your connection.', networkErr);
  }

  if (!response.ok) {
    const errBody = await response.json().catch(() => ({}));
    const msg = errBody?.error?.message || `HTTP ${response.status}`;

    if (response.status === 400) throw new AssessmentError('auth',      'Bad request — check your API key.', msg);
    if (response.status === 403) throw new AssessmentError('auth',      'Invalid or unauthorised API key.', msg);
    if (response.status === 429) throw new AssessmentError('rateLimit', 'Rate limit reached. Please wait a moment.', msg);
    if (response.status >= 500)  throw new AssessmentError('server',    'Gemini server error. Try again shortly.', msg);

    throw new AssessmentError('api', msg, errBody);
  }

  const data = await response.json();

  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';

  if (!rawText) {
    throw new AssessmentError('empty', 'No content returned from the model.', data);
  }

  const cleaned = rawText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();

  try {
    return JSON.parse(cleaned);
  } catch (parseErr) {
    throw new AssessmentError('parse', 'Model returned invalid JSON.', rawText);
  }
}

// ─── Validation ──────────────────────────────────────────────────────────────

/**
 * Validates the raw input before sending to the API.
 * Returns an array of error strings (empty = valid).
 *
 * @param {Object} params
 * @returns {string[]}
 */
function validateInput({ side, context, mechanism, painLevel }) {
  const errors = [];

  if (!side || !['left', 'right'].includes(side)) {
    errors.push('Please select a knee (left or right) on the body diagram.');
  }
  if (!context || context.trim().length < 10) {
    errors.push('Injury context must be at least 10 characters.');
  }
  if (!mechanism || mechanism === '') {
    errors.push('Please select the mechanism of injury.');
  }
  const pain = Number(painLevel);
  if (isNaN(pain) || pain < 1 || pain > 10) {
    errors.push('Pain level must be between 1 and 10.');
  }

  return errors;
}

// ─── Public class ─────────────────────────────────────────────────────────────

export class KneeAssessment {
  /**
   * @param {Object} config
   * @param {string} config.apiKey  - Gemini API key // gemini-key
   */
  constructor({ apiKey }) {
    if (!apiKey) throw new Error('KneeAssessment: apiKey is required.');
    this.apiKey = apiKey; // gemini-key
  }

  /**
   * Run a knee pain assessment.
   *
   * @param {Object}         params
   * @param {'left'|'right'} params.side
   * @param {string}         params.context
   * @param {string}         params.mechanism
   * @param {number|string}  params.painLevel
   *
   * @returns {Promise<AssessmentResult>}
   */
  async analyse(params) {
    const validationErrors = validateInput(params);
    if (validationErrors.length > 0) {
      throw new AssessmentError('validation', validationErrors.join(' '), validationErrors);
    }

    const prompt = buildPrompt({
      ...params,
      painLevel: Number(params.painLevel),
    });

    const result = await callGeminiAPI(this.apiKey, prompt); // gemini-key

    // Attach derived helpers to the result
    result.isEmergency = result.urgency === 'emergency';
    result.urgencyLabel = {
      routine:   'Routine — book a GP visit',
      soon:      'Soon — within a few days',
      urgent:    'Urgent — today if possible',
      emergency: 'Emergency — seek care now',
    }[result.urgency] ?? result.urgency;

    return result;
  }
}

// ─── Standalone function (no class needed) ───────────────────────────────────

/**
 * Convenience wrapper — use when you don't want to instantiate a class.
 *
 * @example
 * const result = await assessKneePain({
 *   apiKey:    'YOUR_GEMINI_KEY',   // gemini-key
 *   side:      'left',
 *   context:   'Twisted while playing football 2 days ago, swelling on the outer side.',
 *   mechanism: 'Sudden twist or pivot',
 *   painLevel: 7,
 * });
 */
export async function assessKneePain({ apiKey, ...params }) {
  const assessment = new KneeAssessment({ apiKey }); // gemini-key
  return assessment.analyse(params);
}

// ─── Custom error class ───────────────────────────────────────────────────────

export class AssessmentError extends Error {
  /**
   * @param {'validation'|'network'|'auth'|'rateLimit'|'server'|'api'|'empty'|'parse'} code
   * @param {string} message  - Human-readable message for display
   * @param {*}      [detail] - Raw error detail for debugging
   */
  constructor(code, message, detail = null) {
    super(message);
    this.name   = 'AssessmentError';
    this.code   = code;
    this.detail = detail;
  }
}

// ─── UI helpers ───────────────────────────────────────────────────────────────

/**
 * Maps urgency level → CSS class name / colour token.
 */
export const URGENCY_STYLES = {
  routine:   { colour: '#4a9060', bg: '#0a2010', label: 'Routine'   },
  soon:      { colour: '#c8a020', bg: '#1a1400', label: 'Soon'      },
  urgent:    { colour: '#d06020', bg: '#1a0e00', label: 'Urgent'    },
  emergency: { colour: '#d03030', bg: '#1a0808', label: 'Emergency' },
};

/**
 * Maps next-step type → SVG path data (24×24 viewBox, stroke-only).
 */
export const STEP_ICONS = {
  doctor:    '<path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" stroke-linecap="round"/>',
  physio:    '<path d="M13 10V3L4 14h7v7l9-11h-7z" stroke-linecap="round" stroke-linejoin="round"/>',
  imaging:   '<circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35" stroke-linecap="round"/>',
  rest:      '<path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z" stroke-linejoin="round"/>',
  emergency: '<path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
};

/**
 * Renders a plain-text summary of an assessment result.
 *
 * @param {AssessmentResult} result
 * @returns {string}
 */
export function resultToPlainText(result) {
  const lines = [
    `ORTHOASSIST ASSESSMENT`,
    `Urgency: ${result.urgencyLabel}`,
    `Summary: ${result.summary}`,
    ``,
    `Possible causes:`,
    ...result.possibleCauses.map(c => `  • ${c.label} (${c.likelihood}) — ${c.note}`),
    ``,
    `Red flags to watch for:`,
    ...result.redFlags.map(f => `  • ${f}`),
    ``,
    `Immediate care:`,
    ...result.immediateCare.map(i => `  • ${i}`),
    ``,
    `Next steps:`,
    ...result.nextSteps.map(s => `  ${s.title}: ${s.description}`),
    ``,
    result.disclaimer,
  ];
  return lines.join('\n');
}

/**
 * @typedef {Object} AssessmentResult
 * @property {'routine'|'soon'|'urgent'|'emergency'} urgency
 * @property {string} urgencyLabel          - Derived human-readable label
 * @property {boolean} isEmergency          - Derived boolean shortcut
 * @property {string} summary
 * @property {{ label: string, likelihood: 'high'|'moderate'|'low', note: string }[]} possibleCauses
 * @property {string[]} redFlags
 * @property {string[]} immediateCare
 * @property {{ title: string, description: string, type: string }[]} nextSteps
 * @property {string} disclaimer
 */

// ─── CLI entry point (only when run directly) ──────────────────────────────────

const scriptPath = process.argv[1] ?? '';
const isCli = scriptPath.endsWith('gemini_integration.js') || scriptPath.includes('/gemini_integration.js');

if (isCli) {
  const rl  = readline.createInterface({ input: process.stdin, output: process.stdout });
  const ask = (q) => new Promise(resolve => rl.question(q, resolve));

  const side      = await ask('Which knee? (left/right): ');
  const context   = await ask('Describe your injury: ');
  const mechanism = await ask('Mechanism (e.g. Sudden twist, Fall, Overuse): ');
  const painLevel = await ask('Pain level (1-10): ');
  rl.close();

  const result = await assessKneePain({
    apiKey: process.env.GEMINI_API_KEY, // gemini-key — loaded from .env
    side,
    context,
    mechanism,
    painLevel,
  });

  console.log('\n--- OrthoAssist Assessment ---\n');
  console.log(resultToPlainText(result));

  // Exercises tab (same as before)
  const exercisesKey = process.env.API_NINJAS_API_KEY || process.env.EXERCISES_API_KEY;
  const youtubeKey   = process.env.YOUTUBE_API_KEY;

  if (exercisesKey && youtubeKey) {
    try {
      const { suggestKneeExercises, exercisePlanToPlainText } = await import('./exercises.js');
      const exercisePlan = await suggestKneeExercises({
        exercisesApiKey: exercisesKey,
        youtubeApiKey:   youtubeKey,
        urgency:         result.urgency,
      });
      console.log('\n--- Exercise Suggestions ---\n');
      console.log(exercisePlanToPlainText(exercisePlan));
    } catch (err) {
      console.warn('\n(Exercise suggestions unavailable:', err.message, ')');
    }
  } else {
    console.log('\n--- Exercise Suggestions ---\n');
    console.log('Set API_NINJAS_API_KEY and YOUTUBE_API_KEY in .env to see personalised exercise suggestions.');
  }
}


