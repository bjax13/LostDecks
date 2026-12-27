import posthog, { DisplaySurveyType } from "posthog-js";

const key = import.meta.env.VITE_POSTHOG_KEY?.trim() ?? "";
const host = import.meta.env.VITE_POSTHOG_HOST?.trim() || "https://us.i.posthog.com";
const feedbackSurveyId = import.meta.env.VITE_POSTHOG_SURVEY_ID?.trim() ?? "";

const POSTHOG_UID_KEY = "shardstash.posthogUid";
const RECENT_SIGNUP_KEY = "shardstash.recentSignup";
const RECENT_SIGNUP_MAX_MS = 30 * 60 * 1000;
export const AI_PHOTO_IMPORT_FLAG = "ai-photo-import";

let initialized = false;

function readStoredPostHogUid() {
  if (typeof window === "undefined" || !window.localStorage) {
    return null;
  }
  try {
    return window.localStorage.getItem(POSTHOG_UID_KEY);
  } catch {
    return null;
  }
}

function writeStoredPostHogUid(uid) {
  if (typeof window === "undefined" || !window.localStorage) {
    return;
  }
  try {
    window.localStorage.setItem(POSTHOG_UID_KEY, uid);
  } catch {
    // Ignore quota / private-mode failures; identify still runs.
  }
}

function clearStoredPostHogUid() {
  if (typeof window === "undefined" || !window.localStorage) {
    return;
  }
  try {
    window.localStorage.removeItem(POSTHOG_UID_KEY);
  } catch {
    // Ignore storage failures.
  }
}

export function isPostHogConfigured() {
  return Boolean(key);
}

export function getPostHogFeedbackSurveyId() {
  return feedbackSurveyId;
}

/** True when the survey is present and has not been stopped (end_date in the past). */
export function isActiveFeedbackSurvey(survey) {
  if (!survey || survey.id !== feedbackSurveyId) {
    return false;
  }
  if (survey.start_date) {
    const start = new Date(survey.start_date);
    if (!Number.isNaN(start.getTime()) && start.getTime() > Date.now()) {
      return false;
    }
  }
  if (survey.end_date) {
    const end = new Date(survey.end_date);
    if (!Number.isNaN(end.getTime()) && end.getTime() <= Date.now()) {
      return false;
    }
  }
  return true;
}

/**
 * Resolves true when PostHog still serves the configured feedback survey as active.
 * Use this to hide the FAB after PostHog stops the survey (e.g. responses_limit).
 */
export function fetchPostHogFeedbackSurveyAvailability() {
  return new Promise((resolve) => {
    if (!initialized || !feedbackSurveyId) {
      resolve(false);
      return;
    }

    const resolveFromList = (surveys) => {
      resolve((surveys ?? []).some(isActiveFeedbackSurvey));
    };

    posthog.getSurveys((surveys, context) => {
      if (context?.isLoaded) {
        resolveFromList(surveys);
        return;
      }
      posthog.getSurveys((fresh) => resolveFromList(fresh), true);
    });
  });
}

export function initPostHog() {
  if (initialized || !key) {
    return;
  }

  posthog.init(key, {
    api_host: host,
    capture_pageview: false,
    capture_pageleave: true,
    capture_exceptions: true,
    person_profiles: "identified_only",
    // Custom FAB triggers surveys; do not show PostHog's automatic survey chrome.
    disable_surveys_automatic_display: true,
    advanced_enable_surveys: true,
    before_send: sanitizePostHogEvent,
  });
  initialized = true;
}

export function capturePostHogException(error, properties = {}) {
  if (!initialized) {
    return;
  }
  posthog.captureException(error, properties);
}

export function openPostHogFeedbackSurvey() {
  if (!initialized || !feedbackSurveyId) {
    return;
  }

  const displayIfActive = (surveys) => {
    if (!(surveys ?? []).some(isActiveFeedbackSurvey)) {
      return;
    }
    posthog.displaySurvey(feedbackSurveyId, {
      displayType: DisplaySurveyType.Popover,
      ignoreConditions: true,
      ignoreDelay: true,
    });
  };

  posthog.getSurveys((surveys, context) => {
    if (context?.isLoaded) {
      displayIfActive(surveys);
      return;
    }
    posthog.getSurveys((fresh) => displayIfActive(fresh), true);
  });
}

/** Strip one-time secrets from URLs before analytics or logging. */
export function sanitizePageViewUrl(href) {
  if (typeof href !== "string" || href.length === 0) {
    return href;
  }
  try {
    const url = new URL(href);
    url.searchParams.delete("token");
    const redirect = url.searchParams.get("redirect");
    if (redirect?.includes("token")) {
      const nested = new URL(redirect, url.origin);
      nested.searchParams.delete("token");
      const pathname = nested.pathname || "/discord/link";
      url.searchParams.set("redirect", `${pathname}${nested.search}`);
    }
    return url.toString();
  } catch {
    return href
      .replace(/([?&])token=[^&]*/gi, "$1")
      .replace(/\?&/g, "?")
      .replace(/[?&]$/, "");
  }
}

const POSTHOG_URL_PROPERTY_KEYS = [
  "$current_url",
  "$session_entry_url",
  "$initial_current_url",
  "$referrer",
];

export function sanitizePostHogEvent(event) {
  if (!event || typeof event !== "object") {
    return event;
  }
  const properties = event.properties;
  if (!properties || typeof properties !== "object") {
    return event;
  }
  let changed = false;
  const next = { ...properties };
  for (const prop of POSTHOG_URL_PROPERTY_KEYS) {
    if (typeof next[prop] === "string") {
      const sanitized = sanitizePageViewUrl(next[prop]);
      if (sanitized !== next[prop]) {
        next[prop] = sanitized;
        changed = true;
      }
    }
  }
  return changed ? { ...event, properties: next } : event;
}

export function capturePostHogPageView() {
  if (!initialized) {
    return;
  }
  posthog.capture("$pageview", {
    $current_url: sanitizePageViewUrl(window.location.href),
  });
}

/**
 * PostHog feature flag `ai-photo-import` is on by default; only an explicit false disables it.
 */
export function isAiPhotoImportEnabled() {
  if (!isPostHogConfigured()) {
    return true;
  }
  try {
    const enabled = posthog.isFeatureEnabled(AI_PHOTO_IMPORT_FLAG);
    if (enabled === false) {
      return false;
    }
    return true;
  } catch {
    return true;
  }
}

export function captureEvent(name, properties = {}) {
  if (!initialized) {
    return;
  }
  posthog.capture(name, properties);
}

/** @param {string} uid Firebase user id for the account that just registered */
export function markRecentSignup(uid) {
  if (!uid || typeof window === "undefined" || !window.sessionStorage) {
    return;
  }
  try {
    window.sessionStorage.setItem(RECENT_SIGNUP_KEY, JSON.stringify({ uid, savedAt: Date.now() }));
  } catch {
    // Ignore storage failures.
  }
}

export function clearRecentSignup() {
  if (typeof window === "undefined" || !window.sessionStorage) {
    return;
  }
  try {
    window.sessionStorage.removeItem(RECENT_SIGNUP_KEY);
  } catch {
    // Ignore storage failures.
  }
}

/**
 * True once within RECENT_SIGNUP_MAX_MS after signup_completed for the same uid; clears when read.
 * @param {{ uid?: string, now?: number }} [options]
 */
export function consumeRecentSignup({ uid, now = Date.now() } = {}) {
  if (!uid || typeof window === "undefined" || !window.sessionStorage) {
    return false;
  }
  try {
    const raw = window.sessionStorage.getItem(RECENT_SIGNUP_KEY);
    if (!raw) {
      return false;
    }
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      clearRecentSignup();
      return false;
    }
    window.sessionStorage.removeItem(RECENT_SIGNUP_KEY);
    if (parsed?.uid !== uid) {
      return false;
    }
    const savedAt = typeof parsed.savedAt === "number" ? parsed.savedAt : Number.NaN;
    if (!Number.isFinite(savedAt) || now - savedAt > RECENT_SIGNUP_MAX_MS) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function resetPostHogUser() {
  clearRecentSignup();
  if (!initialized) {
    clearStoredPostHogUid();
    return;
  }
  posthog.reset();
  clearStoredPostHogUid();
}

export function syncPostHogUser(firebaseUser) {
  if (!initialized) {
    return;
  }
  if (!firebaseUser?.uid) {
    // Keep the anonymous distinct id across signed-out page loads.
    return;
  }

  const previousUid = readStoredPostHogUid();
  if (previousUid && previousUid !== firebaseUser.uid) {
    posthog.reset();
  }

  // Identify by Firebase uid only — do not send email or display name.
  posthog.identify(firebaseUser.uid);
  writeStoredPostHogUid(firebaseUser.uid);
}
