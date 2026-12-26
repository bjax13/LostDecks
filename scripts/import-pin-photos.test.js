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
  parseArgs,
  resolveImportVersion,
  applyPinImageMap,
  pruneOrphanWebps,
} = require("./import-pin-photos.js");
const os = require("node:os");
const fsp = require("node:fs/promises");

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

test("resolveImportVersion bumps existing positives only when --bump", () => {
  assert.equal(
    resolveImportVersion(undefined, { bump: false, defaultVersion: 1, explicitVersion: null }),
    1,
  );
  assert.equal(
    resolveImportVersion(0, { bump: false, defaultVersion: 1, explicitVersion: null }),
    1,
  );
  assert.equal(
    resolveImportVersion(1, { bump: false, defaultVersion: 1, explicitVersion: null }),
    1,
  );
  assert.equal(
    resolveImportVersion(2, { bump: true, defaultVersion: 1, explicitVersion: null }),
    3,
  );
  assert.equal(
    resolveImportVersion(1, { bump: true, defaultVersion: 1, explicitVersion: null }),
    2,
  );
});

test("resolveImportVersion applies explicit --version to already-enabled pins", () => {
  assert.equal(resolveImportVersion(1, { bump: false, defaultVersion: 1, explicitVersion: 5 }), 5);
  assert.equal(resolveImportVersion(3, { bump: false, defaultVersion: 1, explicitVersion: 2 }), 2);
});

test("applyPinImageMap honors explicit --version on existing pins", () => {
  const imageMap = { pins: { "PIN-CF-01": 1 } };
  applyPinImageMap(imageMap, {
    manifestIds: ["PIN-CF-01"],
    processed: [{ pinId: "PIN-CF-01" }],
    opts: { prune: false, bump: false, version: 4, versionExplicit: true },
  });
  assert.equal(imageMap.pins["PIN-CF-01"], 4);
});

test("parseArgs rejects --bump together with --version", () => {
  assert.throws(
    () => parseArgs(["node", "script", "--bump", "--version", "3", "--manifest", "m.json"]),
    /--bump.*--version|Cannot use --bump/,
  );
});

test("applyPinImageMap merges partial manifest without prune", () => {
  const imageMap = {
    pins: { "PIN-KEEP-01": 1, "PIN-KEEP-02": 2 },
  };
  applyPinImageMap(imageMap, {
    manifestIds: ["PIN-NEW-01"],
    processed: [{ pinId: "PIN-NEW-01" }],
    opts: { prune: false, bump: false, version: 1 },
  });
  assert.equal(imageMap.pins["PIN-KEEP-01"], 1);
  assert.equal(imageMap.pins["PIN-KEEP-02"], 2);
  assert.equal(imageMap.pins["PIN-NEW-01"], 1);
});

test("applyPinImageMap with --prune drops unlisted and failed manifest pins", () => {
  const imageMap = {
    pins: { "PIN-KEEP-01": 1, "PIN-DROP-01": 1 },
  };
  applyPinImageMap(imageMap, {
    manifestIds: ["PIN-NEW-01", "PIN-FAIL-01"],
    processed: [{ pinId: "PIN-NEW-01" }],
    opts: { prune: true, bump: false, version: 1 },
  });
  assert.equal(imageMap.pins["PIN-KEEP-01"], undefined);
  assert.equal(imageMap.pins["PIN-DROP-01"], undefined);
  assert.equal(imageMap.pins["PIN-FAIL-01"], undefined);
  assert.equal(imageMap.pins["PIN-NEW-01"], 1);
});

test("applyPinImageMap --bump increments existing pin versions", () => {
  const imageMap = { pins: { "PIN-CF-01": 1 } };
  applyPinImageMap(imageMap, {
    manifestIds: ["PIN-CF-01", "PIN-CF-02"],
    processed: [{ pinId: "PIN-CF-01" }, { pinId: "PIN-CF-02" }],
    opts: { prune: false, bump: true, version: 1 },
  });
  assert.equal(imageMap.pins["PIN-CF-01"], 2);
  assert.equal(imageMap.pins["PIN-CF-02"], 1);
});

test("pruneOrphanWebps removes only unlisted pin files", async () => {
  const dir = await fsp.mkdtemp(path.join(os.tmpdir(), "pin-webp-prune-"));
  try {
    for (const id of ["PIN-KEEP-01", "PIN-DROP-01"]) {
      for (const size of [96, 320, 800]) {
        await fsp.writeFile(path.join(dir, `${id}-${size}.webp`), "x");
      }
    }
    await pruneOrphanWebps(dir, new Set(["PIN-KEEP-01"]));
    assert.ok(fs.existsSync(path.join(dir, "PIN-KEEP-01-320.webp")));
    assert.equal(fs.existsSync(path.join(dir, "PIN-DROP-01-320.webp")), false);
  } finally {
    await fsp.rm(dir, { recursive: true, force: true });
  }
});
