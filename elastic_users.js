// elastic_users.js
import 'dotenv/config';
import { Client } from '@elastic/elasticsearch';

const client = new Client({
  node: process.env.ELASTIC_URL,
  auth: { apiKey: process.env.ELASTIC_API_KEY }
});

// ─── User profiles ────────────────────────────────────────────────────────────

export async function createUserProfile(profile) {
  await client.index({
    index:    'users',
    id:       profile.uid,
    document: profile
  });
}

export async function getUserProfile(uid) {
  try {
    const result = await client.get({ index: 'users', id: uid });
    return result._source;
  } catch {
    return null;
  }
}

// ─── Assessment history ───────────────────────────────────────────────────────

export async function saveAssessment(uid, assessment, doctors) {
  await client.index({
    index:    'assessments',
    document: {
      uid,
      assessment,
      doctors,
      createdAt: new Date().toISOString()
    }
  });
}

export async function getUserAssessments(uid) {
  const result = await client.search({
    index: 'assessments',
    query: { match: { uid } },
    sort:  [{ createdAt: { order: 'desc' } }]
  });

  return result.hits.hits.map(hit => hit._source);
}