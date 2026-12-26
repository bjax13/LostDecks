const test = require("node:test");
const assert = require("node:assert/strict");
const {
  analyzeTrackedFile,
  checkRepoSecretsHygiene,
  findFirebaseApiKeys,
  isTrackedEnvFile,
} = require("./check-repo-secrets-hygiene");

// Built at runtime so the hygiene scanner does not flag this tracked test file.
const SAMPLE_KEY = ["AIza", "SyAbCdEfGhIjKlMnOpQrStUvWxYz0123456"].join("");

test("findFirebaseApiKeys detects a raw Firebase API key", () => {
  assert.deepEqual(findFirebaseApiKeys(`key=${SAMPLE_KEY}`), [SAMPLE_KEY]);
});

test("findFirebaseApiKeys ignores non-matching placeholders", () => {
  assert.deepEqual(findFirebaseApiKeys("VITE_FIREBASE_API_KEY=demo-api-key"), []);
});

test("isTrackedEnvFile allows example env templates", () => {
  assert.equal(isTrackedEnvFile("frontend/.env.example"), false);
  assert.equal(isTrackedEnvFile("frontend/.env.emulator.example"), false);
  assert.equal(isTrackedEnvFile("frontend/.env"), true);
  assert.equal(isTrackedEnvFile("mobile/.env.local"), true);
});

test("analyzeTrackedFile flags firebase.public.json, .env, and API keys", () => {
  const violations = analyzeTrackedFile("config/firebase.public.json", '{"apiKey":"x"}');
  assert.ok(violations.some((v) => v.kind === "firebase-public-json"));

  const envViolations = analyzeTrackedFile("secrets/.env", "VITE_FOO=bar\n");
  assert.ok(envViolations.some((v) => v.kind === "tracked-env-file"));

  const keyViolations = analyzeTrackedFile("leak.txt", `export KEY=${SAMPLE_KEY}\n`);
  assert.ok(keyViolations.some((v) => v.kind === "firebase-api-key"));
});

test("checkRepoSecretsHygiene passes on clean synthetic tree", () => {
  const files = ["README.md", "frontend/.env.example"];
  const contents = {
    "README.md": "# ShardStash\n",
    "frontend/.env.example": "VITE_FIREBASE_API_KEY=replace-me\n",
  };
  const violations = checkRepoSecretsHygiene({
    repoRoot: "/tmp/unused",
    listFiles: () => files,
    readFile: (rel) => contents[rel],
  });
  assert.equal(violations.length, 0);
});

test("checkRepoSecretsHygiene fails when a tracked file embeds an API key", () => {
  const violations = checkRepoSecretsHygiene({
    repoRoot: "/tmp/unused",
    listFiles: () => ["bad.txt"],
    readFile: () => SAMPLE_KEY,
  });
  assert.equal(violations.length, 1);
  assert.equal(violations[0].kind, "firebase-api-key");
});
