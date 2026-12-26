const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const sharp = require("sharp");
const { spawnSync } = require("node:child_process");
const {
  loadOrientedSource,
  squareExtractFromBox,
  extractSquareCrop,
} = require("./import-pin-photos.js");

const ROOT = path.resolve(__dirname, "..");
const MANIFEST = path.join(ROOT, "scripts/data/pin-photo-import-manifest.json");
const FIXTURE_MANIFEST = path.join(ROOT, "scripts/fixtures/pin-import/test-manifest.json");
const FIXTURE_DIR = path.join(ROOT, "scripts/fixtures/pin-import");

test("pin photo import manifest is valid JSON with unique pin ids", () => {
  const manifest = JSON.parse(fs.readFileSync(MANIFEST, "utf8"));
  const ids = [];
  for (const box of manifest.boxes ?? []) {
    ids.push(box.pinId);
  }
  assert.ok(ids.length > 0);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(!manifest.grids?.length, "use per-pin square boxes, not grids");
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

test("loadOrientedSource applies EXIF orientation before crop geometry", async () => {
  const exifPath = path.join(FIXTURE_DIR, "exif-orientation-6.jpg");
  if (!fs.existsSync(exifPath)) {
    await sharp({
      create: {
        width: 40,
        height: 80,
        channels: 3,
        background: { r: 200, g: 50, b: 50 },
      },
    })
      .jpeg()
      .withMetadata({ orientation: 6 })
      .toFile(exifPath);
  }

  const raw = await sharp(exifPath).metadata();
  assert.equal(raw.width, 40);
  assert.equal(raw.height, 80);

  const { buffer, meta } = await loadOrientedSource(exifPath);
  assert.equal(meta.width, 80);
  assert.equal(meta.height, 40);

  const extract = squareExtractFromBox(meta, { cx: 0.5, cy: 0.5, size: 0.5 });
  const cropped = await extractSquareCrop(buffer, meta, { cx: 0.5, cy: 0.5, size: 0.5 });
  const cm = await sharp(cropped).metadata();
  assert.equal(cm.width, cm.height);
  assert.ok(extract.width === extract.height);
});
