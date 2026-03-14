#!/usr/bin/env node
/**
 * OrthoAssist — Integration Test
 *
 * Simulates the frontend flow:
 * 1. User gets assessment output (gemini_integration.js)
 * 2. User clicks "Exercises" tab → gets suggested exercises with embedded videos (exercises.js)
 */

import 'dotenv/config';
import { assessKneePain, resultToPlainText } from './gemini_integration.js';
import { suggestKneeExercises, exercisePlanToPlainText } from './exercises.js';

// ─── Sample input (mirrors frontend form) ─────────────────────────────────────

const SAMPLE_ASSESSMENT_PARAMS = {
  side:      'left',
  context:   'Twisted knee playing football 3 days ago. Some swelling on the outer side, pain when bending.',
  mechanism: 'Sudden twist or pivot',
  painLevel: 5,
};

// ─── Test runner ──────────────────────────────────────────────────────────────

async function runIntegrationTest() {
  const geminiKey   = process.env.GEMINI_API_KEY;
  const exercisesKey = process.env.API_NINJAS_API_KEY || process.env.EXERCISES_API_KEY;
  const youtubeKey   = process.env.YOUTUBE_API_KEY;

  if (!geminiKey) {
    console.error('Missing GEMINI_API_KEY in .env. Cannot run assessment.');
    process.exit(1);
  }

  console.log('═'.repeat(60));
  console.log('  ORTHOASSIST — Integration Test');
  console.log('═'.repeat(60));

  // ─── Step 1: Assessment (gemini_integration.js) ─────────────────────────────
  console.log('\n[1/2] Running knee assessment (gemini_integration.js)...\n');

  let assessment;
  try {
    assessment = await assessKneePain({
      apiKey:   geminiKey,
      ...SAMPLE_ASSESSMENT_PARAMS,
    });
    console.log(resultToPlainText(assessment));
  } catch (err) {
    console.error('Assessment failed:', err.message);
    process.exit(1);
  }

  // ─── Step 2: Exercises tab (exercises.js) — assume user clicked ─────────────
  console.log('\n' + '─'.repeat(60));
  console.log('[2/2] User clicked Exercises tab (exercises.js)...\n');

  if (!exercisesKey || !youtubeKey) {
    console.log('(Skipping exercises: set API_NINJAS_API_KEY and YOUTUBE_API_KEY in .env)');
    return;
  }

  try {
    const exercisePlan = await suggestKneeExercises({
      exercisesApiKey: exercisesKey,
      youtubeApiKey:   youtubeKey,
      urgency:         assessment.urgency,
    });

    console.log(exercisePlanToPlainText(exercisePlan));

    // Show embed URLs for frontend reference (iframe src)
    if (exercisePlan.exercises.some(ex => ex.video)) {
      console.log('\n--- Embed URLs (for frontend iframes) ---');
      exercisePlan.exercises.forEach((ex, i) => {
        if (ex.video) {
          console.log(`${i + 1}. ${ex.name}: ${ex.video.embedUrl}`);
        }
      });
    }
  } catch (err) {
    console.error('Exercise suggestions failed:', err.message);
  }
}

runIntegrationTest();
