import { firebaseConfigIsComplete, resolveFirebaseConfig } from "./firebaseConfig";

const BASE_ENV = { ...process.env };

describe("firebaseConfig", () => {
  afterEach(() => {
    process.env = { ...BASE_ENV };
  });

  it("is incomplete when EXPO_PUBLIC_FIREBASE_* env vars are unset", () => {
    for (const key of Object.keys(process.env)) {
      if (key.startsWith("EXPO_PUBLIC_FIREBASE_")) {
        delete process.env[key];
      }
    }
    const config = resolveFirebaseConfig();
    expect(firebaseConfigIsComplete(config)).toBe(false);
    expect(config.apiKey).toBe("");
  });

  it("reads config strictly from environment variables", () => {
    process.env.EXPO_PUBLIC_FIREBASE_API_KEY = "test-api-key";
    process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN = "example.firebaseapp.com";
    process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID = "demo-project";
    process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET = "demo-project.appspot.com";
    process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID = "123";
    process.env.EXPO_PUBLIC_FIREBASE_APP_ID = "1:123:web:abc";
    process.env.EXPO_PUBLIC_FIREBASE_MEASUREMENT_ID = "G-TEST";

    const config = resolveFirebaseConfig();
    expect(firebaseConfigIsComplete(config)).toBe(true);
    expect(config.projectId).toBe("demo-project");
    expect(config.authDomain).toBe("example.firebaseapp.com");
  });
});
