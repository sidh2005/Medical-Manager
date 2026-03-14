/**
 * OrthoAssist — CLI entry point
 * Runs a full assessment then fetches product recommendations.
 *
 * Usage:
 *   node ortho-cli.js
 *
 * Requires GEMINI_API_KEY in your .env file.
 */

import 'dotenv/config';
import * as readline from 'readline';
import { assessKneePain } from './gemini_integration.js';
import { getProductRecommendations, formatProductReport } from './device_care.js';

const rl  = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = (q) => new Promise(resolve => rl.question(q, resolve));

// ── Step 1: Gather input ──────────────────────────────────────────────────────

const side      = await ask('Which knee? (left/right): ');
const context   = await ask('Describe your injury: ');
const mechanism = await ask('Mechanism (e.g. Sudden twist, Fall, Overuse): ');
const painLevel = await ask('Pain level (1-10): ');
rl.close();

const apiKey = process.env.GEMINI_API_KEY;

// ── Step 2: Clinical assessment ───────────────────────────────────────────────

console.log('\n⏳ Running assessment...\n');

let result;
try {
  result = await assessKneePain({ apiKey, side, context, mechanism, painLevel });
} catch (err) {
  console.error(`Assessment failed [${err.code}]: ${err.message}`);
  process.exit(1);
}

// Print the assessment (reuse your existing resultToPlainText or inline it here)
console.log('─────────────────────────────────────────');
console.log('  ORTHOASSIST ASSESSMENT');
console.log('─────────────────────────────────────────');
console.log(`Urgency : ${result.urgencyLabel}`);
console.log(`Summary : ${result.summary}\n`);

console.log('Possible causes:');
result.possibleCauses.forEach(c =>
  console.log(`  • ${c.label} (${c.likelihood}) — ${c.note}`)
);

console.log('\nRed flags to watch for:');
result.redFlags.forEach(f => console.log(`  • ${f}`));

console.log('\nImmediate care:');
result.immediateCare.forEach(i => console.log(`  • ${i}`));

console.log('\nNext steps:');
result.nextSteps.forEach(s => console.log(`  ${s.title}: ${s.description}`));

console.log(`\n${result.disclaimer}`);

// ── Step 3: Skip products for emergency cases ─────────────────────────────────

if (result.isEmergency) {
  console.log('\n🚨 Emergency urgency detected — please seek immediate care.');
  console.log('   Product recommendations are not shown for emergency presentations.');
  process.exit(0);
}

// ── Step 4: Product recommendations ──────────────────────────────────────────

console.log('\n⏳ Fetching product recommendations...\n');

let products;
try {
  products = await getProductRecommendations({ apiKey, assessment: result, side });
} catch (err) {
  console.error(`Product lookup failed [${err.code}]: ${err.message}`);
  process.exit(1);
}

console.log('─────────────────────────────────────────');
console.log(formatProductReport(products));