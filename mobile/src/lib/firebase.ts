import AsyncStorage from "@react-native-async-storage/async-storage";
import { type FirebaseApp, getApp, getApps, initializeApp } from "firebase/app";
import {
  type Auth,
  browserLocalPersistence,
  connectAuthEmulator,
  getAuth,
  // @ts-expect-error RN persistence is exported for React Native targets
  getReactNativePersistence,
  initializeAuth,
} from "firebase/auth";
import { connectFirestoreEmulator, type Firestore, getFirestore } from "firebase/firestore";
import { connectFunctionsEmulator, type Functions, getFunctions } from "firebase/functions";
import { Platform } from "react-native";

import { firebaseConfigIsComplete, resolveFirebaseConfig } from "./firebaseConfig";

export type FirebasePublicConfig = {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  measurementId: string;
};

function readEnv(key: string): string {
  return (process.env[key] ?? "").trim();
}

export const firebaseConfig: FirebasePublicConfig = resolveFirebaseConfig();

export const hasFirebaseConfig = firebaseConfigIsComplete(firebaseConfig);

if (!hasFirebaseConfig) {
  console.warn(
    "Firebase is not configured. Copy mobile/.env.example to mobile/.env and set EXPO_PUBLIC_FIREBASE_* to enable auth and stash sync (browse works offline).",
  );
}

const useEmulators = readEnv("EXPO_PUBLIC_USE_EMULATORS").toLowerCase() === "true";

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;
let functions: Functions | null = null;

if (hasFirebaseConfig) {
  app = getApps().length ? getApp() : initializeApp(firebaseConfig);
  if (Platform.OS === "web") {
    try {
      auth = initializeAuth(app, { persistence: browserLocalPersistence });
    } catch {
      auth = getAuth(app);
    }
  } else {
    try {
      auth = initializeAuth(app, {
        persistence: getReactNativePersistence(AsyncStorage),
      });
    } catch {
      auth = getAuth(app);
    }
  }
  db = getFirestore(app);
  functions = getFunctions(app);
}

if (useEmulators && auth && db && functions) {
  const authUrl = readEnv("EXPO_PUBLIC_FIREBASE_AUTH_EMULATOR_URL") || "http://127.0.0.1:9099";
  const fsHost = readEnv("EXPO_PUBLIC_FIRESTORE_EMULATOR_HOST") || "127.0.0.1";
  const fsPort = Number(readEnv("EXPO_PUBLIC_FIRESTORE_EMULATOR_PORT") || 8080);
  const fnHost = readEnv("EXPO_PUBLIC_FUNCTIONS_EMULATOR_HOST") || "127.0.0.1";
  const fnPort = Number(readEnv("EXPO_PUBLIC_FUNCTIONS_EMULATOR_PORT") || 5001);

  try {
    connectAuthEmulator(auth, authUrl, { disableWarnings: true });
  } catch {
    // already connected
  }
  try {
    connectFirestoreEmulator(db, fsHost, fsPort);
  } catch {
    // already connected
  }
  try {
    connectFunctionsEmulator(functions, fnHost, fnPort);
  } catch {
    // already connected
  }
}

export { app, auth, db, functions };
