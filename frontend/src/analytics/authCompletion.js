import { getAdditionalUserInfo } from "firebase/auth";
import { LOGIN_COMPLETED, SIGNUP_COMPLETED } from "./events.js";
import { captureEvent, markRecentSignup, syncPostHogUser } from "./posthog.js";

/** When `isNewUser` is missing, treat account as new if creation and last sign-in are within this window. */
export const AUTH_FRESH_ACCOUNT_MAX_MS = 2 * 60 * 1000;

const SIGNUP_COMPLETED_EMITTED_PREFIX = "shardstash.signupCompleted.";

function parseFirebaseAuthMetadataTime(value) {
  if (!value || typeof value !== "string") {
    return Number.NaN;
  }
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

function hasSignupCompletedEmitted(uid) {
  if (!uid || typeof window === "undefined" || !window.localStorage) {
    return false;
  }
  try {
    return window.localStorage.getItem(`${SIGNUP_COMPLETED_EMITTED_PREFIX}${uid}`) === "1";
  } catch {
    return false;
  }
}

function markSignupCompletedEmitted(uid) {
  if (!uid || typeof window === "undefined" || !window.localStorage) {
    return;
  }
  try {
    window.localStorage.setItem(`${SIGNUP_COMPLETED_EMITTED_PREFIX}${uid}`, "1");
  } catch {
    // Ignore storage failures.
  }
}

/**
 * Firebase sometimes omits `isNewUser` on popup sign-in; fall back to metadata timestamps.
 * @param {import("firebase/auth").UserCredential} credential
 */
export function resolveAuthIsNewUser(credential) {
  const additional = getAdditionalUserInfo(credential);
  if (additional?.isNewUser === true) {
    return true;
  }
  if (additional?.isNewUser === false) {
    return false;
  }

  const user = credential?.user;
  const createdMs = parseFirebaseAuthMetadataTime(user?.metadata?.creationTime);
  const lastSignInMs = parseFirebaseAuthMetadataTime(user?.metadata?.lastSignInTime);
  if (Number.isFinite(createdMs) && Number.isFinite(lastSignInMs)) {
    return Math.abs(lastSignInMs - createdMs) <= AUTH_FRESH_ACCOUNT_MAX_MS;
  }
  return false;
}

/**
 * Identify first so auth funnel events count as identified events (person_profiles: identified_only).
 * @param {import("firebase/auth").User | null | undefined} user
 * @param {string} eventName
 * @param {Record<string, unknown>} properties
 */
function captureAuthCompletionEvent(user, eventName, properties) {
  if (!user?.uid) {
    return;
  }
  syncPostHogUser(user);
  captureEvent(eventName, properties);
  if (eventName === SIGNUP_COMPLETED) {
    markRecentSignup(user.uid);
  }
}

/** @param {import("firebase/auth").User} user @param {string} method */
export function captureSignupCompleted(user, method) {
  if (hasSignupCompletedEmitted(user?.uid)) {
    captureLoginCompleted(user, method);
    return;
  }
  captureAuthCompletionEvent(user, SIGNUP_COMPLETED, { method });
  markSignupCompletedEmitted(user.uid);
}

/** @param {import("firebase/auth").User} user @param {string} method */
export function captureLoginCompleted(user, method) {
  captureAuthCompletionEvent(user, LOGIN_COMPLETED, { method });
}

/**
 * @param {import("firebase/auth").UserCredential} credential
 * @param {string} method Provider id (e.g. google.com)
 */
export function captureProviderAuthCompletion(credential, method) {
  if (resolveAuthIsNewUser(credential)) {
    captureSignupCompleted(credential.user, method);
    return;
  }
  captureLoginCompleted(credential.user, method);
}
