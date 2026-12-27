const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const sharp = require("sharp");
const {
  ROOT,
  KNOWN_SKU_LEDGER_PATH,
  FIRESTORE_RULES_PATH,
  PIN_IMAGES_DIR,
  CATALOG_REL_PATHS,
  MAP_PATHS,
  WEBP_SIZES,
  WEBP_NAME_RE,
  readUtf8,
  readJson,
  readPinsCatalog,
  readStoryCatalog,
  loadKnownSkuLedger,
  assertSortedUnique,
  extractValidSkuIdRegex,
  pinIdsFromCatalog,
  skuIdsFromCatalogs,
  buildSkuResolutionIndex,
  assertByteIdenticalCatalogSurfaces,
  gitRefAvailable,
  loadCatalogsAtGitRef,
  loadLedgerAtGitRef,
  pinsWithImages,
  catalogIdsForMaps,
  listPinWebpFilesOnDisk,
} = require("./catalogIntegrity.js");
const { loadCatalogSkuPaths } = require("./sitemapPaths.js");

const SCRIPT_PATH = path.join(ROOT, "scripts/generate-pins-catalog.js");
const COMMITTED_PINS_PATH = path.join(ROOT, CATALOG_REL_PATHS.pins);

test("append-only known SKU ledger covers every shipped id and never shrinks vs origin/main", () => {
  const story = readStoryCatalog();
  const pins = readPinsCatalog();
  const ledger = loadKnownSkuLedger();
  const headSkuIds = skuIdsFromCatalogs(story, pins);
  const headPinIds = pinIdsFromCatalog(pins).all;

  assertSortedUnique(ledger.skuIds, "known-sku-ids.json skuIds");
  assertSortedUnique(ledger.pinIds, "known-sku-ids.json pinIds");

  const ledgerSkuSet = new Set(ledger.skuIds);
  const ledgerPinSet = new Set(ledger.pinIds);

  const missingFromLedger = [...headSkuIds].filter((id) => !ledgerSkuSet.has(id));
  assert.deepEqual(
    missingFromLedger,
    [],
    `catalog SKU ids missing from ledger (append to known-sku-ids.json): ${missingFromLedger.join(", ")}`,
  );

  const missingPinsFromLedger = headPinIds.filter((id) => !ledgerPinSet.has(id));
  assert.deepEqual(
    missingPinsFromLedger,
    [],
    `pin ids missing from ledger pinIds: ${missingPinsFromLedger.join(", ")}`,
  );

  const lookup = buildSkuResolutionIndex(story, pins);
  const unresolvedLedger = ledger.skuIds.filter((id) => !lookup.getSkuRecord(id));
  assert.deepEqual(
    unresolvedLedger,
    [],
    `ledger skuIds that do not resolve in HEAD catalogs: ${unresolvedLedger.join(", ")}`,
  );

  const mainRef = gitRefAvailable("origin/main") ? "origin/main" : null;
  if (mainRef) {
    const mainLedger = loadLedgerAtGitRef(mainRef);
    if (mainLedger) {
      const shrunk = mainLedger.skuIds.filter((id) => !ledgerSkuSet.has(id));
      assert.deepEqual(
        shrunk,
        [],
        `known-sku-ids.json shrank vs ${mainRef}: removed ${shrunk.join(", ")}`,
      );
    }

    const mainCatalogs = loadCatalogsAtGitRef(mainRef);
    if (mainCatalogs) {
      const mainSkuIds = skuIdsFromCatalogs(mainCatalogs.story, mainCatalogs.pins);
      const dropped = [...mainSkuIds].filter((id) => !lookup.getSkuRecord(id));
      assert.deepEqual(
        dropped,
        [],
        `SKU ids present on ${mainRef} no longer resolve (active or retired): ${dropped.join(", ")}`,
      );
    }
  }
});

test("cross-surface catalogs are byte-identical across web, mobile, and functions when present", () => {
  assertByteIdenticalCatalogSurfaces("pins");
  assertByteIdenticalCatalogSurfaces("story");
});

test("pins catalog generator output matches committed frontend catalog byte-for-byte", () => {
  const committed = readUtf8(COMMITTED_PINS_PATH);
  const tmpOut = path.join(os.tmpdir(), `pins-catalog-gen-${process.pid}.json`);
  try {
    const result = spawnSync(process.execPath, [SCRIPT_PATH], {
      cwd: ROOT,
      encoding: "utf8",
      env: { ...process.env, PINS_CATALOG_OUT: tmpOut },
    });
    assert.equal(result.status, 0, result.stderr || result.stdout);
    const generated = fs.readFileSync(tmpOut, "utf8");
    assert.equal(
      generated,
      committed,
      "Regenerated pins-catalog.json differs from committed file; run npm run generate:pins-catalog",
    );
  } finally {
    fs.rmSync(tmpOut, { force: true });
  }
});

test("pin WebPs and map files stay consistent with pins-catalog.json", async () => {
  const pins = readPinsCatalog();
  const catalogPinIds = catalogIdsForMaps(pins);
  const withImages = pinsWithImages(pins);
  const imagePinIds = new Set(withImages.map((p) => p.id));

  for (const pin of withImages) {
    for (const size of WEBP_SIZES) {
      const filePath = path.join(PIN_IMAGES_DIR, `${pin.id}-${size}.webp`);
      assert.ok(fs.existsSync(filePath), `missing WebP for ${pin.id} at ${size}px`);
      const stat = fs.statSync(filePath);
      assert.ok(stat.size > 0, `${filePath} is empty`);
      const meta = await sharp(filePath).metadata();
      assert.equal(meta.width, size, `${filePath} width`);
      assert.equal(meta.height, size, `${filePath} height`);
      assert.equal(meta.width, meta.height, `${filePath} must be square`);
      const oriented = await sharp(filePath).rotate().metadata();
      assert.equal(
        oriented.width,
        size,
        `${filePath} EXIF orientation would change displayed width`,
      );
      assert.equal(
        oriented.height,
        size,
        `${filePath} EXIF orientation would change displayed height`,
      );
    }
  }

  const onDisk = listPinWebpFilesOnDisk();
  const orphans = [];
  for (const filePath of onDisk) {
    const name = path.basename(filePath);
    const match = WEBP_NAME_RE.exec(name);
    assert.ok(match, `unexpected pin-images file name: ${name}`);
    const pinId = match[1];
    if (!imagePinIds.has(pinId)) {
      orphans.push(name);
    }
  }
  assert.deepEqual(
    orphans.sort(),
    [],
    `orphan WebP files for pins without image >= 1: ${orphans.join(", ")}`,
  );

  const mapFiles = [
    [MAP_PATHS.pinImages, "pins"],
    [MAP_PATHS.pinArchive, "pins"],
    [MAP_PATHS.pinStore, "pins"],
  ];
  for (const [mapPath, key] of mapFiles) {
    const map = readJson(mapPath);
    const entries = Object.keys(map[key] ?? {});
    const dangling = entries.filter((id) => !catalogPinIds.has(id));
    assert.deepEqual(
      dangling,
      [],
      `${path.relative(ROOT, mapPath)} keys not in catalog (active or retired): ${dangling.join(", ")}`,
    );
  }

  const imageMap = readJson(MAP_PATHS.pinImages);
  for (const [id, version] of Object.entries(imageMap.pins ?? {})) {
    assert.ok(catalogPinIds.has(id), `pin-images.json id not in catalog: ${id}`);
    if (version > 0) {
      const pin = [...pins.pins, ...pins.retired].find((p) => p.id === id);
      assert.ok(pin, id);
      assert.equal(pin.image, version, `${id} catalog image version must match pin-images.json`);
    }
  }
});

test("SKU uniqueness, firestore regex, lookup resolution, and retired exclusions hold", () => {
  const story = readStoryCatalog();
  const pins = readPinsCatalog();
  const { listed, retired } = pinIdsFromCatalog(pins);
  const listedSet = new Set(listed);
  const retiredSet = new Set(retired);
  const overlap = listed.filter((id) => retiredSet.has(id));
  assert.deepEqual(overlap, [], `pins listed and retired overlap: ${overlap.join(", ")}`);

  const allPinIds = [...listed, ...retired];
  assert.equal(new Set(allPinIds).size, allPinIds.length, "duplicate pin ids across catalog");

  const storySkuIds = (story.skus ?? []).map((s) => s.skuId);
  const pinSkuIds = (pins.skus ?? []).map((s) => s.skuId);
  assert.equal(new Set(storySkuIds).size, storySkuIds.length, "duplicate story deck sku ids");
  assert.equal(new Set(pinSkuIds).size, pinSkuIds.length, "duplicate listed pin sku ids");

  const rulesSource = fs.readFileSync(FIRESTORE_RULES_PATH, "utf8");
  const skuPattern = extractValidSkuIdRegex(rulesSource);
  const lookup = buildSkuResolutionIndex(story, pins);
  const allSkuIds = [...skuIdsFromCatalogs(story, pins)];

  const regexFailures = allSkuIds.filter((id) => !skuPattern.test(id));
  assert.deepEqual(
    regexFailures,
    [],
    `SKU ids failing firestore validSkuId regex: ${regexFailures.join(", ")}`,
  );

  const unresolvedSkus = allSkuIds.filter((id) => !lookup.getSkuRecord(id));
  assert.deepEqual(
    unresolvedSkus,
    [],
    `getSkuRecord returned null for: ${unresolvedSkus.join(", ")}`,
  );

  for (const skuId of allSkuIds) {
    const rec = lookup.getSkuRecord(skuId);
    assert.ok(rec?.card, `getSkuRecord(${skuId}).card is null`);
    assert.ok(
      lookup.getCollectibleRecord(rec.cardId),
      `getCollectibleRecord(${rec.cardId}) is null for sku ${skuId}`,
    );
  }

  const catalogPaths = loadCatalogSkuPaths();
  const pathSet = new Set(catalogPaths);
  for (const id of retired) {
    assert.equal(listedSet.has(id), false, `retired pin ${id} still in pins list`);
    assert.equal(pinSkuIds.includes(id), false, `retired pin ${id} still in pins.skus`);
    assert.equal(
      pathSet.has(`/collectibles/${id}`),
      false,
      `retired pin ${id} appears in sitemap SKU paths`,
    );
    assert.equal(
      pathSet.has(`/collectibles/${id}/${id}`),
      false,
      `retired pin ${id} appears in sitemap SKU paths (sku route)`,
    );
    assert.ok(lookup.isRetiredPinId(id), id);
    assert.ok(
      lookup.getCollectibleRecord(id),
      `retired pin ${id} must still resolve for collections`,
    );
    assert.ok(lookup.getSkuRecord(id), `retired pin ${id} sku must resolve for collections`);
  }

  const browseSkuIds = new Set([...(story.skus ?? []).map((s) => s.skuId), ...pinSkuIds]);
  for (const id of retired) {
    assert.equal(browseSkuIds.has(id), false, `retired pin ${id} in default browse sku list`);
  }
});

test("known-sku-ids.json path is committed at repo root scripts/data", () => {
  assert.ok(fs.existsSync(KNOWN_SKU_LEDGER_PATH), "missing scripts/data/known-sku-ids.json");
});
