import { getAdditionalUserInfo } from "firebase/auth";
import { LOGIN_COMPLETED, SIGNUP_COMPLETED } from "./events.js";
import { captureEvent, markRecentSignup, syncPostHogUser } from "./posthog.js";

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
  const created = user?.metadata?.creationTime;
  const lastSignIn = user?.metadata?.lastSignInTime;
  if (created && lastSignIn && created === lastSignIn) {
    return true;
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
  captureAuthCompletionEvent(user, SIGNUP_COMPLETED, { method });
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
