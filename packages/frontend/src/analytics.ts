import posthog from 'posthog-js';

const POSTHOG_KEY = import.meta.env.VITE_POSTHOG_KEY as string | undefined;
const POSTHOG_HOST = (import.meta.env.VITE_POSTHOG_HOST as string | undefined) ?? 'https://us.i.posthog.com';

let initialized = false;

export function initAnalytics() {
  if (!POSTHOG_KEY || initialized) return;
  posthog.init(POSTHOG_KEY, {
    api_host: POSTHOG_HOST,
    capture_pageview: true,
    capture_pageleave: true,
    autocapture: false,
    persistence: 'localStorage',
  });
  initialized = true;
}

function capture(event: string, properties?: Record<string, unknown>) {
  if (!initialized) return;
  posthog.capture(event, properties);
}

// ─── Event tracking functions ────────────────────────────────────────────────

/** Fired when a PGN game is successfully imported into the review board. */
export function trackPgnImported(source: 'paste' | 'file' | 'lichess', moveCount: number) {
  capture('pgn_imported', { source, move_count: moveCount });
}

/**
 * Fired when Stockfish analysis completes for a game.
 * Includes accuracy scores and counts of blunders/mistakes.
 */
export function trackGameAnalyzed(props: {
  moveCount: number;
  whiteAccuracy: number;
  blackAccuracy: number;
  blunderCount: number;
  mistakeCount: number;
  depth?: number;
}) {
  capture('game_analyzed', {
    move_count: props.moveCount,
    white_accuracy: Math.round(props.whiteAccuracy),
    black_accuracy: Math.round(props.blackAccuracy),
    blunder_count: props.blunderCount,
    mistake_count: props.mistakeCount,
    depth: props.depth,
  });
}

/**
 * Fired when a user navigates to a blunder or mistake position in review mode.
 * Call this when the review ply index lands on a critical moment.
 */
export function trackBlunderClicked(props: {
  classification: 'blunder' | 'mistake';
  san: string;
  moveNumber: number;
  color: 'w' | 'b';
  cpLoss: number;
}) {
  capture('blunder_clicked', {
    classification: props.classification,
    san: props.san,
    move_number: props.moveNumber,
    color: props.color === 'w' ? 'white' : 'black',
    cp_loss: props.cpLoss,
  });
}

/** Fired on app mount to track session start time. */
const SESSION_START_KEY = '__chess_coach_session_start';

export function trackSessionStart() {
  if (!initialized) return;
  sessionStorage.setItem(SESSION_START_KEY, String(Date.now()));
  capture('session_started');
}

/** Fired on beforeunload to track session length. */
export function trackSessionEnd() {
  if (!initialized) return;
  const startStr = sessionStorage.getItem(SESSION_START_KEY);
  if (!startStr) return;
  const durationSeconds = Math.round((Date.now() - parseInt(startStr, 10)) / 1000);
  // Use sendBeacon via PostHog's capture so it fires even during page unload
  posthog.capture('session_ended', { duration_seconds: durationSeconds });
  sessionStorage.removeItem(SESSION_START_KEY);
}

/** Fired when a user navigates away from the landing page to the app. */
export function trackLandingConversion(source?: string) {
  capture('landing_conversion', { referrer_source: source });
}

// ─── Onboarding funnel events ─────────────────────────────────────────────────

/** Fired on first ever visit when the sample game is pre-loaded. */
export function trackOnboardingStarted() {
  capture('onboarding_started');
}

/** Fired when the import modal is opened for the first time. */
export function trackOnboardingImportOpened() {
  capture('onboarding_import_opened');
}

/** Fired after a user completes their first manual import. */
export function trackOnboardingImportCompleted(source: 'paste' | 'file' | 'lichess') {
  capture('onboarding_import_completed', { source });
}

/** Fired when analysis completes during the onboarding flow. */
export function trackOnboardingAnalysisCompleted(props: {
  blunderCount: number;
  mistakeCount: number;
}) {
  capture('onboarding_analysis_completed', props);
}

/** Fired when the tooltip overlay is dismissed. */
export function trackOnboardingTooltipDismissed() {
  capture('onboarding_tooltip_dismissed');
}

/** Fired when the user dismisses the sample banner and imports their own game. */
export function trackOnboardingCompleted() {
  capture('onboarding_completed');
}
