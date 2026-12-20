/**
 * Ensures emulator/deploy tooling pins firebase-tools@15 so Java 21 machines
 * do not pull firebase-tools@16+ (Java 22+).
 */

const fs = require("node:fs");
const path = require("node:path");
const { listTrackedFiles } = require("./check-repo-secrets-hygiene");

const PINNED_PACKAGE = "firebase-tools@15";

const SCAN_PREFIXES = ["scripts/", ".github/workflows/"];
const ROOT_PACKAGE_JSON = "package.json";

/** Unpinned `npx` package name (must be firebase-tools@15). */
const NPX_UNPINNED = /\bnpx\s+(?:--yes\s+)?firebase-tools(?!@15)\b/;

/** Unpinned spawn/npx args array before emulators or deploy. */
const NPX_ARG_UNPINNED = /["']firebase-tools["']\s*,\s*["'](?:emulators:|deploy)/;

function relativePathsToScan(repoRoot) {
  const tracked = listTrackedFiles(repoRoot);
  const paths = new Set();

  if (tracked.includes(ROOT_PACKAGE_JSON)) {
    paths.add(ROOT_PACKAGE_JSON);
  }

  for (const file of tracked) {
    if (SCAN_PREFIXES.some((prefix) => file.startsWith(prefix))) {
      if (file.endsWith(".test.js")) {
        continue;
      }
      if (file.endsWith(".js") || file.endsWith(".yml") || file.endsWith(".yaml")) {
        paths.add(file);
      }
    }
  }

  return [...paths].sort();
}

function lineCodeWithoutComments(line) {
  const trimmed = line.trim();
  if (
    trimmed.startsWith("//") ||
    trimmed.startsWith("/*") ||
    trimmed.startsWith("*") ||
    trimmed.startsWith("*/")
  ) {
    return "";
  }
  return line.replace(/\/\/.*$/, "");
}

function findUnpinnedFirebaseToolsLines(text) {
  if (!text || typeof text !== "string") {
    return [];
  }

  const offenders = [];
  const lines = text.split(/\r?\n/);

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.includes("firebase-tools")) {
      continue;
    }
    const code = lineCodeWithoutComments(line);
    if (!code) {
      continue;
    }
    if (code.includes(PINNED_PACKAGE)) {
      continue;
    }
    if (NPX_UNPINNED.test(code) || NPX_ARG_UNPINNED.test(code)) {
      offenders.push({ lineNumber: i + 1, line: line.trimEnd() });
    }
  }

  return offenders;
}

function checkFirebaseToolsPin({
  repoRoot = path.resolve(__dirname, ".."),
  paths = relativePathsToScan(repoRoot),
  readFile = (relativePath) => fs.readFileSync(path.join(repoRoot, relativePath), "utf8"),
} = {}) {
  const violations = [];

  for (const relativePath of paths) {
    let content;
    try {
      content = readFile(relativePath);
    } catch {
      continue;
    }
    const lines = findUnpinnedFirebaseToolsLines(content);
    for (const entry of lines) {
      violations.push({
        path: relativePath,
        lineNumber: entry.lineNumber,
        line: entry.line,
        message: `Use ${PINNED_PACKAGE} (firebase-tools@16+ requires Java 22+).`,
      });
    }
  }

  return violations;
}

function formatPinViolations(violations) {
  return violations.map((v) => `${v.path}:${v.lineNumber}: ${v.message}\n  ${v.line}`).join("\n");
}

function main() {
  const violations = checkFirebaseToolsPin();
  if (violations.length === 0) {
    console.log(`Firebase tools pin: OK (invocations use ${PINNED_PACKAGE}).`);
    return;
  }

  console.error("Firebase tools pin check failed:\n");
  console.error(formatPinViolations(violations));
  process.exit(1);
}

if (require.main === module) {
  main();
}

module.exports = {
  PINNED_PACKAGE,
  checkFirebaseToolsPin,
  findUnpinnedFirebaseToolsLines,
  formatPinViolations,
  relativePathsToScan,
};
