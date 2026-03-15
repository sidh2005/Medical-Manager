// js/state.js
// ─── Shared application state ─────────────────────────────────────────────────

export const state = {
  uid:               null,  // set after login/signup/guest
  selectedKnee:      '',   // 'left' | 'right'
  currentAssessment: null,
};

// ─── Constants ────────────────────────────────────────────────────────────────

export const URGENCY_CONFIG = {
  routine: {
    icon: '🟢',
    color: 'var(--routine)',
    bg: 'rgba(58,170,110,0.1)',
    borderColor: 'rgba(58,170,110,0.25)',
    label: 'Routine',
    sub: 'Book a GP visit at your convenience',
  },
  soon: {
    icon: '🟡',
    color: 'var(--soon)',
    bg: 'rgba(200,145,42,0.1)',
    borderColor: 'rgba(200,145,42,0.25)',
    label: 'See a Doctor Soon',
    sub: 'Aim to be seen within the next few days',
  },
  urgent: {
    icon: '🟠',
    color: 'var(--urgent)',
    bg: 'rgba(212,98,42,0.1)',
    borderColor: 'rgba(212,98,42,0.25)',
    label: 'Urgent',
    sub: 'Seek care today if possible',
  },
  emergency: {
    icon: '🔴',
    color: 'var(--emergency)',
    bg: 'rgba(214,50,50,0.1)',
    borderColor: 'rgba(214,50,50,0.3)',
    label: 'Emergency',
    sub: 'Seek immediate medical attention now',
  },
};

export const STEP_ICONS = {
  doctor:    '🏥',
  physio:    '⚡',
  imaging:   '🔬',
  rest:      '❤️',
  emergency: '🚨',
};