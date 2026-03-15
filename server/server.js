// server.js
import 'dotenv/config';
import express from 'express';
import cors from 'cors';

import { signUp, logIn, logInAsGuest }        from './auth.js';
import { saveAssessment, getUserAssessments }  from './elastic_users.js';
import { assessKneePain }                      from './gemini_integration.js';
import { findDoctorsFromAssessment }           from './doctor_map.js';
import { getProductRecommendations }           from './device_care.js';
import { suggestKneeExercises }                from './exercises.js';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname  = dirname(__filename);

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(join(__dirname, '..', 'frontend')));

// ─── Auth ─────────────────────────────────────────────────────────────────────

// POST /auth/signup
// body: { email, password, name }
app.post('/auth/signup', async (req, res) => {
  try {
    const { email, password, name } = req.body;
    const user = await signUp(email, password, name);
    res.json(user);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// POST /auth/login
// body: { email, password }
app.post('/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await logIn(email, password);
    res.json(user);
  } catch (err) {
    res.status(401).json({ error: err.message });
  }
});

// POST /auth/guest
// body: {}
app.post('/auth/guest', async (req, res) => {
  try {
    const user = await logInAsGuest();
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Assessment ───────────────────────────────────────────────────────────────

// POST /assess
// body: { uid, side, context, mechanism, painLevel, lat, lng }
// Returns: full assessment + nearby doctors + products + exercises
app.post('/assess', async (req, res) => {
  const { uid, side, context, mechanism, painLevel, lat, lng } = req.body;

  // Validate required fields
  if (!uid || !side || !context || !mechanism || !painLevel) {
    return res.status(400).json({ error: 'Missing required fields: uid, side, context, mechanism, painLevel' });
  }

  try {
    // 1. Gemini assessment
    const assessment = await assessKneePain({
      apiKey: process.env.GEMINI_API_KEY,
      side, context, mechanism, painLevel
    });

    // 2. Nearby doctors (only if coords provided)
    let doctors = [];
    if (lat && lng) {
      doctors = await findDoctorsFromAssessment(assessment, lat, lng);
    }

    // 3. Product recommendations
    const products = await getProductRecommendations({
      apiKey: process.env.PRODUCT_GEMINI_API_KEY,
      assessment,
      side
    });

    // 4. Exercise suggestions
    const exercises = await suggestKneeExercises({
      exercisesApiKey: process.env.API_NINJAS_API_KEY,
      youtubeApiKey:   process.env.YOUTUBE_API_KEY,
      urgency:         assessment.urgency
    });

    // 5. Save everything to Elasticsearch
    await saveAssessment(uid, { ...assessment, painLevel }, doctors);

    res.json({ assessment, doctors, products, exercises });

  } catch (err) {
    console.error('Assessment error:', err);
    res.status(500).json({ error: err.message });
  }
});

// ─── History ──────────────────────────────────────────────────────────────────

// GET /history/:uid
// Returns all past assessments for a user, newest first
app.get('/history/:uid', async (req, res) => {
  try {
    const history = await getUserAssessments(req.params.uid);
    res.json(history);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Health check ─────────────────────────────────────────────────────────────

app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ─── Start ────────────────────────────────────────────────────────────────────

const PORT = process.env.PORT ?? 3000;

app.get('*', (req, res) => {
  res.sendFile(join(__dirname, '..', 'frontend', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`\n🚀 Medical Manager API running on http://localhost:${PORT}`);
  console.log('\nEndpoints:');
  console.log('  POST /auth/signup     — create account');
  console.log('  POST /auth/login      — log in');
  console.log('  POST /auth/guest      — guest session');
  console.log('  POST /assess          — full knee assessment');
  console.log('  GET  /history/:uid    — assessment history');
  console.log('  GET  /health          — health check\n');
});