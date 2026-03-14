import express from 'express';
import cors from 'cors';
import 'dotenv/config';
import { assessKneePain } from './gemini_integration.js';
import { findDoctorsFromAssessment } from './doctor_map.js';

const app = express();
app.use(cors());
app.use(express.json());

app.post('/api/assess', async (req, res) => {
  try {
    const { side, context, mechanism, painLevel } = req.body;
    const result = await assessKneePain({
      apiKey: process.env.GEMINI_API_KEY,
      side, context, mechanism, painLevel
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/doctors', async (req, res) => {
  try {
    const { assessment, lat, lng } = req.body;
    const doctors = await findDoctorsFromAssessment(assessment, lat, lng);
    res.json(doctors);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.listen(3000, () => console.log('Backend running on http://localhost:3000'));