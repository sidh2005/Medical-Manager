#!/usr/bin/env node

/**
 * OrthoAssist — Knee Exercise Suggestions
 * Integrates API Ninjas Exercises API + YouTube Data API v3
 *
 * Used internally by KneeAssessment — do not call directly unless needed standalone.
 */

// ─── Constants ────────────────────────────────────────────────────────────────

const EXERCISE_API_BASE  = 'https://www.api-ninjas.com/api/exercises';
const YOUTUBE_SEARCH_API = 'https://www.googleapis.com/youtube/v3/search';

// ─── Urgency → exercise plan ──────────────────────────────────────────────────

/**
 * Maps each urgency level to the appropriate muscle groups, exercise types,
 * a clinical safety note, and how many exercises to fetch.
 *
 * Muscles chosen for knee rehab relevance:
 *   quadriceps  → primary knee stabiliser
 *   hamstrings  → posterior chain, reduces anterior knee stress
 *   calves      → secondary knee support via ankle/gastrocnemius
 *   glutes      → hip-knee alignment, offloads patellofemoral joint
 */
const URGENCY_PLAN = {
  emergency: {
    muscles:    [],
    types:      [],
    fetchCount: 0,
    safetyNote: 'Do not exercise. Rest and immobilise the knee. Seek emergency care immediately.',
  },
  urgent: {
    muscles:    ['quadriceps', 'hamstrings'],
    types:      ['stretching'],
    fetchCount: 2,
    safetyNote: 'Gentle stretching only. Stop immediately if pain worsens. No weight-bearing exercises.',
  },
  soon: {
    muscles:    ['quadriceps', 'hamstrings', 'calves'],
    types:      ['stretching', 'strength'],
    fetchCount: 3,
    safetyNote: 'Light rehab exercises are appropriate. Avoid loading through pain. Confirm with your clinician first.',
  },
  routine: {
    muscles:    ['quadriceps', 'hamstrings', 'calves', 'glutes'],
    types:      ['stretching', 'strength'],
    fetchCount: 4,
    safetyNote: 'Progressive strengthening and flexibility work is appropriate at this stage.',
  },
};

// ─── KneeExercises class ──────────────────────────────────────────────────────

export class KneeExercises {
  /**
   * @param {Object} config
   * @param {string} config.exercisesApiKey  - API Ninjas key (X-Api-Key header)
   * @param {string} config.youtubeApiKey    - YouTube Data API v3 key
   */
  constructor({ exercisesApiKey, youtubeApiKey }) {
    if (!exercisesApiKey) throw new Error('KneeExercises: exercisesApiKey is required.');
    if (!youtubeApiKey)   throw new Error('KneeExercises: youtubeApiKey is required.');

    this._exercisesKey = exercisesApiKey;
    this._youtubeKey   = youtubeApiKey;
  }

  // ─── Public API ─────────────────────────────────────────────────────────────

  /**
   * Returns a full exercise plan for the given urgency level, with YouTube
   * video embeds attached to each exercise.
   *
   * @param {'routine'|'soon'|'urgent'|'emergency'} urgency
   * @returns {Promise<ExercisePlan>}
   */
  async getSuggestions(urgency) {
    const plan = URGENCY_PLAN[urgency] ?? URGENCY_PLAN.routine;

    if (plan.fetchCount === 0) {
      return {
        urgency,
        safetyNote: plan.safetyNote,
        exercises:  [],
      };
    }

    const rawExercises = await this._buildExerciseList(plan);

    // Enrich all exercises with video data in parallel (failures don't block)
    const settled = await Promise.allSettled(
      rawExercises.map(ex => this._attachVideo(ex))
    );

    const exercises = settled
      .filter(r => r.status === 'fulfilled')
      .map(r => r.value);

    return {
      urgency,
      safetyNote: plan.safetyNote,
      exercises,
    };
  }

  // ─── Private helpers ─────────────────────────────────────────────────────────

  /**
   * Builds a deduplicated list of exercises by round-robining across
   * muscle groups and exercise types.
   *
   * @param {typeof URGENCY_PLAN[string]} plan
   * @returns {Promise<RawExercise[]>}
   */
  async _buildExerciseList(plan) {
    const { muscles, types, fetchCount } = plan;

    // Each slot picks the next muscle+type via modulo
    const slots = Array.from({ length: fetchCount }, (_, i) => ({
      muscle: muscles[i % muscles.length],
      type:   types[i % types.length],
    }));

    const settled = await Promise.allSettled(
      slots.map(({ muscle, type }) => this._fetchOneExercise(muscle, type))
    );

    const seen = new Set();

    return settled
      .filter(r => r.status === 'fulfilled' && r.value !== null)
      .map(r => r.value)
      .filter(ex => {
        if (seen.has(ex.name)) return false; // deduplicate by name
        seen.add(ex.name);
        return true;
      });
  }

  /**
   * Fetches a single beginner-level exercise from API Ninjas for a given muscle + type.
   *
   * Always requests `difficulty=beginner` because rehab always starts conservatively.
   *
   * @param {string} muscle
   * @param {string} type
   * @returns {Promise<RawExercise|null>}
   */
  async _fetchOneExercise(muscle, type) {
    const url = new URL(EXERCISE_API_BASE);
    url.searchParams.set('muscle',     muscle);
    url.searchParams.set('type',       type);
    url.searchParams.set('difficulty', 'beginner');

    let res;
    try {
      res = await fetch(url.toString(), {
        headers: { 'X-Api-Key': this._exercisesKey },
      });
    } catch (networkErr) {
      throw new ExerciseError('network', 'Failed to reach the exercises API.', networkErr);
    }

    if (!res.ok) {
      if (res.status === 401 || res.status === 403) {
        throw new ExerciseError('auth', 'Invalid API Ninjas key.', res.status);
      }
      throw new ExerciseError('api', `Exercises API returned ${res.status}`, res.status);
    }

    const data = await res.json();
    return data?.[0] ?? null; // first match is sufficient
  }

  /**
   * Searches YouTube Data API v3 for a physio video matching the exercise name,
   * then attaches embed/watch/thumbnail metadata to the exercise object.
   *
   * @param {RawExercise} exercise
   * @returns {Promise<EnrichedExercise>}
   */
  async _attachVideo(exercise) {
    const query = `${exercise.name} knee rehabilitation physiotherapy`;

    const url = new URL(YOUTUBE_SEARCH_API);
    url.searchParams.set('part',             'snippet');
    url.searchParams.set('q',               query);
    url.searchParams.set('type',            'video');
    url.searchParams.set('maxResults',      '1');
    url.searchParams.set('safeSearch',      'strict');
    url.searchParams.set('relevanceLanguage', 'en');
    url.searchParams.set('videoDuration',   'short'); // prefer short demo clips
    url.searchParams.set('key',             this._youtubeKey);

    let video = null;

    try {
      const res  = await fetch(url.toString());
      const data = await res.json();

      const item    = data?.items?.[0];
      const videoId = item?.id?.videoId;

      if (videoId) {
        video = {
          videoId,
          embedUrl:   `https://www.youtube.com/embed/${videoId}?rel=0&modestbranding=1`,
          watchUrl:   `https://www.youtube.com/watch?v=${videoId}`,
          thumbnail:  `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
          title:   item.snippet?.title        ?? null,
          channel: item.snippet?.channelTitle ?? null,
        };
      }
    } catch {
      // Video is best-effort — exercise card still renders without it
    }

    return {
      name:         exercise.name,
      type:         exercise.type,
      muscle:       exercise.muscle,
      difficulty:   exercise.difficulty,
      equipment:    exercise.equipment,
      instructions: exercise.instructions,
      video,
    };
  }
}

// ─── Standalone convenience function ─────────────────────────────────────────

/**
 * Convenience wrapper — use without instantiating the class.
 *
 * @example
 * const plan = await suggestKneeExercises({
 *   exercisesApiKey: 'YOUR_NINJAS_KEY',
 *   youtubeApiKey:   'YOUR_YOUTUBE_KEY',
 *   urgency:         'soon',
 * });
 *
 * @param {Object} params
 * @param {string} params.exercisesApiKey
 * @param {string} params.youtubeApiKey
 * @param {'routine'|'soon'|'urgent'|'emergency'} params.urgency
 * @returns {Promise<ExercisePlan>}
 */
export async function suggestKneeExercises({ exercisesApiKey, youtubeApiKey, urgency }) {
  return new KneeExercises({ exercisesApiKey, youtubeApiKey }).getSuggestions(urgency);
}

// ─── Custom error ─────────────────────────────────────────────────────────────

export class ExerciseError extends Error {
  /**
   * @param {'network'|'auth'|'api'|'youtube'} code
   * @param {string} message
   * @param {*}      [detail]
   */
  constructor(code, message, detail = null) {
    super(message);
    this.name   = 'ExerciseError';
    this.code   = code;
    this.detail = detail;
  }
}

// ─── UI helpers ───────────────────────────────────────────────────────────────

/**
 * Visual style tokens for exercise type chips.
 * Each chip has a foreground colour, background, and display label.
 */
export const EXERCISE_TYPE_STYLES = {
  stretching:       { colour: '#60a0d0', bg: '#0a1a28', label: 'Stretch'   },
  strength:         { colour: '#80c070', bg: '#0a1a0a', label: 'Strength'  },
  cardio:           { colour: '#d08060', bg: '#1a1008', label: 'Cardio'    },
  'olympic_weightlifting': { colour: '#c060d0', bg: '#1a0a1a', label: 'Olympic' },
  plyometrics:      { colour: '#d0c060', bg: '#1a1a08', label: 'Plyo'      },
  powerlifting:     { colour: '#d06060', bg: '#1a0808', label: 'Power'     },
};

/**
 * Visual style tokens for difficulty badges.
 */
export const DIFFICULTY_STYLES = {
  beginner:     { colour: '#60c080', bg: '#081a0f', label: 'Beginner'     },
  intermediate: { colour: '#c8a020', bg: '#1a1400', label: 'Intermediate' },
  expert:       { colour: '#d06040', bg: '#1a1008', label: 'Expert'       },
};

/**
 * Equipment icon paths (24×24 viewBox, stroke-only SVG).
 * Falls back to EQUIPMENT_ICONS.other for unknown values.
 */
export const EQUIPMENT_ICONS = {
  'body only':    '<circle cx="12" cy="5" r="2"/><path d="M12 7v6m0 0l-3 4m3-4l3 4" stroke-linecap="round"/>',
  'dumbbell':     '<rect x="2" y="10" width="4" height="4" rx="1"/><rect x="18" y="10" width="4" height="4" rx="1"/><line x1="6" y1="12" x2="18" y2="12"/><rect x="6" y="9" width="3" height="6" rx="1"/><rect x="15" y="9" width="3" height="6" rx="1"/>',
  'resistance band': '<path d="M4 12h16M4 12c0-3.3 3.6-6 8-6s8 2.7 8 6-3.6 6-8 6-8-2.7-8-6z" stroke-linecap="round"/>',
  'bands':        '<path d="M4 12h16M4 12c0-3.3 3.6-6 8-6s8 2.7 8 6-3.6 6-8 6-8-2.7-8-6z" stroke-linecap="round"/>',
  'foam roll':    '<ellipse cx="12" cy="12" rx="10" ry="4"/><line x1="2" y1="12" x2="22" y2="12"/>',
  'machine':      '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 9h6M9 12h6M9 15h4" stroke-linecap="round"/>',
  'cable':        '<path d="M3 12h8m6 0h4M11 12a1 1 0 102 0 1 1 0 00-2 0" stroke-linecap="round"/>',
  'other':        '<circle cx="12" cy="12" r="9"/><path d="M12 8v4m0 4h.01" stroke-linecap="round"/>',
};

/**
 * Muscle group display labels (API returns snake_case).
 */
export const MUSCLE_LABELS = {
  quadriceps:  'Quadriceps',
  hamstrings:  'Hamstrings',
  calves:      'Calves',
  glutes:      'Glutes',
  adductors:   'Inner Thigh',
  abductors:   'Outer Hip',
  lower_back:  'Lower Back',
  middle_back: 'Mid Back',
};

/**
 * Renders a plain-text summary of an exercise plan (mirrors resultToPlainText style).
 *
 * @param {ExercisePlan} plan
 * @returns {string}
 */
export function exercisePlanToPlainText(plan) {
  const lines = [
    `ORTHOASSIST — EXERCISE SUGGESTIONS`,
    `Safety note: ${plan.safetyNote}`,
    ``,
  ];

  if (plan.exercises.length === 0) {
    lines.push('No exercises recommended at this urgency level.');
    return lines.join('\n');
  }

  plan.exercises.forEach((ex, i) => {
    lines.push(`${i + 1}. ${ex.name}`);
    lines.push(`   Muscle: ${MUSCLE_LABELS[ex.muscle] ?? ex.muscle} | Type: ${ex.type} | Equipment: ${ex.equipment}`);
    lines.push(`   ${ex.instructions}`);
    if (ex.video) {
      lines.push(`   Video: ${ex.video.watchUrl}`);
    }
    lines.push('');
  });

  return lines.join('\n').trimEnd();
}

// ─── JSDoc types ──────────────────────────────────────────────────────────────

/**
 * @typedef {Object} RawExercise
 * @property {string} name
 * @property {string} type         - e.g. "stretching", "strength"
 * @property {string} muscle       - Primary muscle group
 * @property {string} difficulty   - "beginner" | "intermediate" | "expert"
 * @property {string} equipment    - e.g. "body only", "dumbbell"
 * @property {string} instructions - Step-by-step instruction text
 */

/**
 * @typedef {Object} VideoMeta
 * @property {string}      videoId
 * @property {string}      embedUrl   - Ready-to-use iframe src
 * @property {string}      watchUrl   - Full youtube.com/watch URL
 * @property {string}      thumbnail  - hqdefault JPG URL
 * @property {string|null} title      - YouTube video title
 * @property {string|null} channel    - YouTube channel name
 */

/**
 * @typedef {RawExercise & { video: VideoMeta|null }} EnrichedExercise
 */

/**
 * @typedef {Object} ExercisePlan
 * @property {'routine'|'soon'|'urgent'|'emergency'} urgency
 * @property {string}            safetyNote  - Clinical safety message for this urgency
 * @property {EnrichedExercise[]} exercises  - Empty array for emergency urgency
 */