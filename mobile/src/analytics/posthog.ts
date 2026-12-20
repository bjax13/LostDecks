import type { PostHogEventProperties } from "@posthog/core";
import type { User } from "firebase/auth";
import PostHog from "posthog-react-native";
import { readAnalyticsItem, removeAnalyticsItem, writeAnalyticsItem } from "./analyticsStorage";

const key = process.env.EXPO_PUBLIC_POSTHOG_KEY?.trim() ?? "";
const host = process.env.EXPO_PUBLIC_POSTHOG_HOST?.trim() || "https://us.i.posthog.com";

export const AI_PHOTO_IMPORT_FLAG = "ai-photo-import";

const POSTHOG_UID_KEY = "shardstash.posthogUid";
const RECENT_SIGNUP_KEY = "shardstash.recentSignup";
const RECENT_SIGNUP_MAX_MS = 30 * 60 * 1000;

let client: PostHog | null = null;
let initialized = false;

export function isPostHogConfigured(): boolean {
  return Boolean(key);
}

export function initPostHog(): void {
  if (initialized || !key) {
    return;
  }

  client = new PostHog(key, {
    host,
    captureAppLifecycleEvents: false,
    persistence: "memory",
    personProfiles: "identified_only",
    enableSessionReplay: false,
  });
  initialized = true;
}

export function getPostHogClientForTests(): PostHog | null {
  return client;
}

/**
 * PostHog feature flag `ai-photo-import` is on by default; only an explicit false disables it.
 */
export function isAiPhotoImportEnabled(): boolean {
  if (!isPostHogConfigured() || !client) {
    return true;
  }
  try {
    const enabled = client.isFeatureEnabled(AI_PHOTO_IMPORT_FLAG);
    if (enabled === false) {
      return false;
    }
    return true;
  } catch {
    return true;
  }
}

export function captureEvent(name: string, properties: PostHogEventProperties = {}): void {
  if (!initialized || !client) {
    return;
  }
  client.capture(name, properties);
}

export function capturePostHogScreen(pathname: string): void {
  if (!initialized || !client) {
    return;
  }
  client.capture("$pageview", {
    $current_url: pathname,
  });
}

export async function markRecentSignup(uid: string): Promise<void> {
  if (!uid) {
    return;
  }
  await writeAnalyticsItem(RECENT_SIGNUP_KEY, JSON.stringify({ uid, savedAt: Date.now() }));
}

export async function clearRecentSignup(): Promise<void> {
  await removeAnalyticsItem(RECENT_SIGNUP_KEY);
}

export async function consumeRecentSignup({
  uid,
  now = Date.now(),
}: {
  uid?: string;
  now?: number;
} = {}): Promise<boolean> {
  if (!uid) {
    return false;
  }
  const raw = await readAnalyticsItem(RECENT_SIGNUP_KEY);
  if (!raw) {
    return false;
  }
  let parsed: { uid?: string; savedAt?: number } | null = null;
  try {
    parsed = JSON.parse(raw) as { uid?: string; savedAt?: number };
  } catch {
    await clearRecentSignup();
    return false;
  }
  await removeAnalyticsItem(RECENT_SIGNUP_KEY);
  if (parsed?.uid !== uid) {
    return false;
  }
  const savedAt = typeof parsed.savedAt === "number" ? parsed.savedAt : Number.NaN;
  if (!Number.isFinite(savedAt) || now - savedAt > RECENT_SIGNUP_MAX_MS) {
    return false;
  }
  return true;
}

export async function resetPostHogUser(): Promise<void> {
  await clearRecentSignup();
  if (!initialized || !client) {
    await removeAnalyticsItem(POSTHOG_UID_KEY);
    return;
  }
  client.reset();
  await removeAnalyticsItem(POSTHOG_UID_KEY);
}

export async function syncPostHogUser(firebaseUser: User | null | undefined): Promise<void> {
  if (!initialized || !client) {
    return;
  }
  if (!firebaseUser?.uid) {
    return;
  }

  const previousUid = await readAnalyticsItem(POSTHOG_UID_KEY);
  if (previousUid && previousUid !== firebaseUser.uid) {
    client.reset();
  }

  client.identify(firebaseUser.uid);
  await writeAnalyticsItem(POSTHOG_UID_KEY, firebaseUser.uid);
}
