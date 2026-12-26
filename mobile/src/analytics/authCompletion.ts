import type { PostHogEventProperties } from "@posthog/core";
import type { User } from "firebase/auth";
import { readAnalyticsItem, writeAnalyticsItem } from "./analyticsStorage";
import { LOGIN_COMPLETED, SIGNUP_COMPLETED } from "./events";
import { captureEvent, markRecentSignup, syncPostHogUser } from "./posthog";

const SIGNUP_COMPLETED_EMITTED_PREFIX = "shardstash.signupCompleted.";

async function hasSignupCompletedEmitted(uid: string | undefined): Promise<boolean> {
  if (!uid) {
    return false;
  }
  const value = await readAnalyticsItem(`${SIGNUP_COMPLETED_EMITTED_PREFIX}${uid}`);
  return value === "1";
}

async function markSignupCompletedEmitted(uid: string): Promise<void> {
  await writeAnalyticsItem(`${SIGNUP_COMPLETED_EMITTED_PREFIX}${uid}`, "1");
}

async function captureAuthCompletionEvent(
  user: User,
  eventName: string,
  properties: PostHogEventProperties,
): Promise<void> {
  if (!user?.uid) {
    return;
  }
  await syncPostHogUser(user);
  captureEvent(eventName, properties);
  if (eventName === SIGNUP_COMPLETED) {
    await markRecentSignup(user.uid);
  }
}

export async function captureSignupCompleted(user: User, method: string): Promise<void> {
  if (await hasSignupCompletedEmitted(user?.uid)) {
    await captureLoginCompleted(user, method);
    return;
  }
  await captureAuthCompletionEvent(user, SIGNUP_COMPLETED, { method });
  await markSignupCompletedEmitted(user.uid);
}

export async function captureLoginCompleted(user: User, method: string): Promise<void> {
  await captureAuthCompletionEvent(user, LOGIN_COMPLETED, { method });
}
