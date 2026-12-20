/**
 * Fails when tracked git files contain committed secrets/config hazards:
 * - Raw Firebase Web API keys (AIza…)
 * - firebase.public.json
 * - .env files (allows *.example placeholders)
 */

const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

/** Firebase browser API keys are 39 chars: AIza + 35 alnum/_- */
const FIREBASE_API_KEY_PATTERN = /AIza[0-9A-Za-z_-]{35}/g;

function isTrackedEnvFile(relativePath) {
  const base = path.basename(relativePath);
  if (base === ".env") {
    return true;
  }
  if (base.startsWith(".env.") && !base.endsWith(".example")) {
    return true;
  }
  return false;
}

function isFirebasePublicJson(relativePath) {
  return path.basename(relativePath) === "firebase.public.json";
}

function findFirebaseApiKeys(text) {
  if (!text || typeof text !== "string") {
    return [];
  }
  const matches = text.match(FIREBASE_API_KEY_PATTERN);
  return matches ? [...new Set(matches)] : [];
}

function analyzeTrackedFile(relativePath, content) {
  const violations = [];

  if (isFirebasePublicJson(relativePath)) {
    violations.push({
      kind: "firebase-public-json",
      path: relativePath,
      message: "firebase.public.json must not be committed; use .env / CI secrets instead.",
    });
  }

  if (isTrackedEnvFile(relativePath)) {
    violations.push({
      kind: "tracked-env-file",
      path: relativePath,
      message: ".env files must not be committed; use .env.example placeholders.",
    });
  }

  const keys = findFirebaseApiKeys(content);
  for (const key of keys) {
    violations.push({
      kind: "firebase-api-key",
      path: relativePath,
      message: `Raw Firebase API key pattern detected (${key.slice(0, 8)}…).`,
    });
  }

  return violations;
}

function listTrackedFiles(repoRoot) {
  const output = execFileSync("git", ["ls-files", "-z"], {
    cwd: repoRoot,
    encoding: "buffer",
  });
  return output.toString("utf8").split("\0").filter(Boolean);
}

function readTrackedFile(repoRoot, relativePath) {
  return fs.readFileSync(path.join(repoRoot, relativePath), "utf8");
}

function checkRepoSecretsHygiene({
  repoRoot = path.resolve(__dirname, ".."),
  listFiles = () => listTrackedFiles(repoRoot),
  readFile = (relativePath) => readTrackedFile(repoRoot, relativePath),
} = {}) {
  const violations = [];

  for (const relativePath of listFiles()) {
    let content = "";
    try {
      content = readFile(relativePath);
    } catch {
      continue;
    }
    violations.push(...analyzeTrackedFile(relativePath, content));
  }

  return violations;
}

function formatViolations(violations) {
  return violations.map((v) => `${v.path}: ${v.message}`).join("\n");
}

function main() {
  const violations = checkRepoSecretsHygiene();
  if (violations.length === 0) {
    console.log(
      "Repo secrets hygiene: OK (no tracked API keys, .env files, or firebase.public.json).",
    );
    return;
  }

  console.error("Repo secrets hygiene check failed:\n");
  console.error(formatViolations(violations));
  process.exit(1);
}

if (require.main === module) {
  main();
}

module.exports = {
  FIREBASE_API_KEY_PATTERN,
  analyzeTrackedFile,
  checkRepoSecretsHygiene,
  findFirebaseApiKeys,
  formatViolations,
  isFirebasePublicJson,
  isTrackedEnvFile,
  listTrackedFiles,
};
