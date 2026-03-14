#!/usr/bin/env node
/**
 * OrthoAssist — CLI (Assessment + Exercises)
 */
import 'dotenv/config';
import * as readline from 'readline';
import { assessKneePain, resultToPlainText } from './gemini_integration.js';
import { suggestKneeExercises, exercisePlanToPlainText } from './exercises.js';

const rl  = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = (q) => new Promise(resolve => rl.question(q, resolve));

// ── Step 1: Gather input ──────────────────────────────────────────────────────
const side      = await ask('Which knee? (left/right): ');
const context   = await ask('Describe your injury: ');
const mechanism = await ask('Mechanism (e.g. Sudden twist, Fall, Overuse): ');
const painLevel = await ask('Pain level (1-10): ');
rl.close();

const geminiKey   = process.env.GEMINI_API_KEY;
const exercisesKey = process.env.API_NINJAS_API_KEY || process.env.EXERCISES_API_KEY;
const youtubeKey   = process.env.YOUTUBE_API_KEY;

// ── Step 2: Clinical assessment ───────────────────────────────────────────────
console.log('\n⏳ Running assessment...\n');
let assessment;
try {
  assessment = await assessKneePain({ apiKey: geminiKey, side, context, mechanism, painLevel });
} catch (err) {
  console.error(`Assessment failed [${err.code}]: ${err.message}`);
  process.exit(1);
}

console.log('─'.repeat(60));
console.log(resultToPlainText(assessment));
console.log('─'.repeat(60));

// ── Step 3: Skip exercises for emergency ─────────────────────────────────────
if (assessment.isEmergency) {
  console.log('\n🚨 Emergency urgency — please seek immediate care.');
  console.log('   Exercise suggestions are not shown for emergency presentations.');
  process.exit(0);
}

// ── Step 4: Exercise suggestions ─────────────────────────────────────────────
if (!exercisesKey || !youtubeKey) {
  console.log('\n(Skipping exercises: set API_NINJAS_API_KEY and YOUTUBE_API_KEY in .env)');
  process.exit(0);
}

console.log('\n⏳ Fetching exercise suggestions...\n');
try {
  const exercisePlan = await suggestKneeExercises({
    exercisesApiKey: exercisesKey,
    youtubeApiKey:   youtubeKey,
    urgency:         assessment.urgency,
  });

  console.log('─'.repeat(60));
  console.log(exercisePlanToPlainText(exercisePlan));

  if (exercisePlan.exercises.some(ex => ex.video)) {
    console.log('\n--- Embed URLs (for frontend iframes) ---');
    exercisePlan.exercises.forEach((ex, i) => {
      if (ex.video) console.log(`${i + 1}. ${ex.name}: ${ex.video.embedUrl}`);
    });
  }
} catch (err) {
  console.error(`Exercise suggestions failed [${err.code}]: ${err.message}`);
}