import defaults from "../config/firebase.public.json";
import type { FirebasePublicConfig } from "./firebase";

const KEYS: { env: string; key: keyof FirebasePublicConfig }[] = [
  { env: "EXPO_PUBLIC_FIREBASE_API_KEY", key: "apiKey" },
  { env: "EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN", key: "authDomain" },
  { env: "EXPO_PUBLIC_FIREBASE_PROJECT_ID", key: "projectId" },
  { env: "EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET", key: "storageBucket" },
  { env: "EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID", key: "messagingSenderId" },
  { env: "EXPO_PUBLIC_FIREBASE_APP_ID", key: "appId" },
  { env: "EXPO_PUBLIC_FIREBASE_MEASUREMENT_ID", key: "measurementId" },
];

function readEnv(key: string): string {
  return (process.env[key] ?? "").trim();
}

/** Env overrides win; otherwise uses committed public Web SDK config (same project as shardstash.web.app). */
export function resolveFirebaseConfig(): FirebasePublicConfig {
  const base = defaults as FirebasePublicConfig;
  const config = { ...base };
  for (const { env, key } of KEYS) {
    const value = readEnv(env);
    if (value) {
      config[key] = value;
    }
  }
  return config;
}

export function firebaseConfigIsComplete(config: FirebasePublicConfig): boolean {
  return Object.values(config).every((value) => typeof value === "string" && value.length > 0);
}
