import AsyncStorage from "@react-native-async-storage/async-storage";
import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import {
  connectAuthEmulator,
  getAuth,
  initializeAuth,
  type Auth,
  // @ts-expect-error RN persistence is exported for React Native targets
  getReactNativePersistence,
} from "firebase/auth";
import { connectFirestoreEmulator, getFirestore, type Firestore } from "firebase/firestore";
import { connectFunctionsEmulator, getFunctions, type Functions } from "firebase/functions";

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

export const firebaseConfig: FirebasePublicConfig = {
  apiKey: readEnv("EXPO_PUBLIC_FIREBASE_API_KEY"),
  authDomain: readEnv("EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN"),
  projectId: readEnv("EXPO_PUBLIC_FIREBASE_PROJECT_ID"),
  storageBucket: readEnv("EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET"),
  messagingSenderId: readEnv("EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID"),
  appId: readEnv("EXPO_PUBLIC_FIREBASE_APP_ID"),
  measurementId: readEnv("EXPO_PUBLIC_FIREBASE_MEASUREMENT_ID"),
};

export const hasFirebaseConfig = Object.values(firebaseConfig).every((value) => value.length > 0);

const useEmulators = readEnv("EXPO_PUBLIC_USE_EMULATORS").toLowerCase() === "true";

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;
let functions: Functions | null = null;

if (hasFirebaseConfig) {
  app = getApps().length ? getApp() : initializeApp(firebaseConfig);
  try {
    auth = initializeAuth(app, {
      persistence: getReactNativePersistence(AsyncStorage),
    });
  } catch {
    auth = getAuth(app);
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