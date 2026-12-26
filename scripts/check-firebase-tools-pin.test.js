const test = require("node:test");
const assert = require("node:assert/strict");
const {
  checkFirebaseToolsPin,
  findUnpinnedFirebaseToolsLines,
} = require("./check-firebase-tools-pin");

test("findUnpinnedFirebaseToolsLines ignores comments and pinned invocations", () => {
  const text = [
    "// firebase-tools can emit JSON",
    "/** npx firebase-tools without @15 */",
    "npx --yes firebase-tools@15 emulators:exec --only firestore",
    'spawn(npx, ["firebase-tools@15", "deploy"])',
  ].join("\n");
  assert.deepEqual(findUnpinnedFirebaseToolsLines(text), []);
});

test("findUnpinnedFirebaseToolsLines flags unpinned npx and spawn args", () => {
  const text = [
    "npx firebase-tools emulators:start --project demo",
    '["firebase-tools", "emulators:start", "--project", "demo"]',
  ].join("\n");
  const offenders = findUnpinnedFirebaseToolsLines(text);
  assert.equal(offenders.length, 2);
});

test("checkFirebaseToolsPin passes when scripts only use firebase-tools@15", () => {
  const paths = ["package.json", "scripts/dev-local.js"];
  const contents = {
    "package.json": '"test:rules": "npx --yes firebase-tools@15 emulators:exec --only firestore"',
    "scripts/dev-local.js":
      'return spawnCommand(npxCmd, ["--yes", "firebase-tools@15", "emulators:start"], {',
  };
  const violations = checkFirebaseToolsPin({
    repoRoot: "/tmp/unused",
    paths,
    readFile: (rel) => contents[rel],
  });
  assert.equal(violations.length, 0);
});
