// main.js
import 'dotenv/config';
import { assessKneePain, resultToPlainText } from './gemini_integration.js';
import { findDoctorsFromAssessment } from './doctor_map.js';

// ─── Test inputs ──────────────────────────────────────────────────────────────

const TEST_INPUT = {
  side:      'left',
  context:   'Pain while driving for a long time on my knee',
  mechanism: 'overuse',
  painLevel: 1,
};

// Sydney CBD coords — swap these for wherever you want to test
const TEST_LAT = -33.8688;
const TEST_LNG = 151.2093;

// ─── Run ─────────────────────────────────────────────────────────────────────

console.log('─'.repeat(50));
console.log('STEP 1 — Sending to Gemini for assessment...');
console.log('─'.repeat(50));

let assessment;
try {
  assessment = await assessKneePain({
    apiKey: process.env.GEMINI_API_KEY,
    ...TEST_INPUT,
  });
  console.log(resultToPlainText(assessment));
} catch (err) {
  console.error('❌ Gemini failed:', err.message);
  process.exit(1);
}

console.log('\n' + '─'.repeat(50));
console.log('STEP 2 — Finding nearby doctors based on assessment...');
console.log(`         (lat: ${TEST_LAT}, lng: ${TEST_LNG})`);
console.log('─'.repeat(50));

let doctors;
try {
  doctors = await findDoctorsFromAssessment(assessment, TEST_LAT, TEST_LNG);
} catch (err) {
  console.error('❌ Places API failed:', err.message);
  process.exit(1);
}

if (doctors.length === 0) {
  console.log('No doctors found nearby.');
} else {
  console.log(`\nFound ${doctors.length} result(s):\n`);
  doctors.forEach((d, i) => {
    console.log(`[${i + 1}] ${d.name}`);
    console.log(`  📍 ${d.address}`);
    console.log(`  📞 ${d.phone}`);
    console.log(`  ⭐ ${d.rating}`);
    console.log(`  🕐 ${d.openNow === true ? 'Open now' : d.openNow === false ? 'Closed' : 'Hours unknown'}`);
    console.log(`  🗺  ${d.mapsUrl}`);
    console.log();
  });
}

console.log('─'.repeat(50));
console.log('✅ Full pipeline test complete.');
console.log('─'.repeat(50));