const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const ROOT = path.resolve(__dirname, "..");
const MANIFEST = path.join(ROOT, "scripts/data/pin-photo-import-manifest.json");
const FIXTURE_MANIFEST = path.join(ROOT, "scripts/fixtures/pin-import/test-manifest.json");

test("pin photo import manifest is valid JSON with unique pin ids", () => {
  const manifest = JSON.parse(fs.readFileSync(MANIFEST, "utf8"));
  const ids = [];
  for (const grid of manifest.grids ?? []) {
    assert.ok(grid.pinIds?.length, "grid needs pinIds");
    ids.push(...grid.pinIds);
  }
  for (const box of manifest.boxes ?? []) {
    ids.push(box.pinId);
  }
  assert.ok(ids.length > 0);
  assert.equal(new Set(ids).size, ids.length);
});

test("import-pin-photos.js --dry-run accepts manifest", () => {
  const r = spawnSync(
    process.execPath,
    [
      path.join(ROOT, "scripts/import-pin-photos.js"),
      "--manifest",
      FIXTURE_MANIFEST,
      "--dry-run",
      "--no-generate-catalog",
    ],
    { cwd: ROOT, encoding: "utf8" },
  );
  assert.equal(r.status, 0, r.stderr || r.stdout);
  assert.match(r.stdout, /Imported \d+ pins/);
});
