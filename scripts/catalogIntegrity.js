/**
 * Deterministic catalog / asset helpers for scripts/catalog-data-integrity.test.js
 */
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const ROOT = path.resolve(__dirname, "..");
const KNOWN_SKU_LEDGER_PATH = path.join(ROOT, "scripts/data/known-sku-ids.json");
const FIRESTORE_RULES_PATH = path.join(ROOT, "firestore.rules");
const PIN_IMAGES_DIR = path.join(ROOT, "frontend/public/pin-images");

const CATALOG_REL_PATHS = {
  pins: "frontend/src/storyData/pins-catalog.json",
  story: "frontend/src/storyData/storydeck-lt24-with-skus.json",
};

const CROSS_SURFACE_TARGETS = {
  pins: [["frontend/src/storyData/pins-catalog.json", "mobile/src/storyData/pins-catalog.json"]],
  story: [
    [
      "frontend/src/storyData/storydeck-lt24-with-skus.json",
      "mobile/src/storyData/storydeck-lt24-with-skus.json",
    ],
  ],
};

const MAP_PATHS = {
  pinImages: path.join(ROOT, "scripts/data/pin-images.json"),
  pinArchive: path.join(ROOT, "scripts/data/pin-archive-map.json"),
  pinStore: path.join(ROOT, "scripts/data/pin-dragonsteel-store-map.json"),
};

const WEBP_SIZES = [96, 320, 800];
const WEBP_NAME_RE = /^(.+)-(96|320|800)\.webp$/;

function readUtf8(relOrAbs) {
  const p = path.isAbsolute(relOrAbs) ? relOrAbs : path.join(ROOT, relOrAbs);
  return fs.readFileSync(p, "utf8");
}

function readJson(relOrAbs) {
  return JSON.parse(readUtf8(relOrAbs));
}

function readPinsCatalog(rel = CATALOG_REL_PATHS.pins) {
  return readJson(rel);
}

function readStoryCatalog(rel = CATALOG_REL_PATHS.story) {
  return readJson(rel);
}

function loadKnownSkuLedger() {
  const doc = readJson(KNOWN_SKU_LEDGER_PATH);
  if (!Array.isArray(doc.skuIds) || !Array.isArray(doc.pinIds)) {
    throw new Error("known-sku-ids.json must contain skuIds and pinIds arrays");
  }
  return doc;
}

function assertSortedUnique(ids, label) {
  const sorted = [...ids].sort();
  const unique = new Set(ids);
  if (unique.size !== ids.length) {
    const seen = new Set();
    const dupes = ids.filter((id) => {
      if (seen.has(id)) return true;
      seen.add(id);
      return false;
    });
    throw new Error(`${label}: duplicate ids: ${[...new Set(dupes)].join(", ")}`);
  }
  for (let i = 0; i < ids.length; i += 1) {
    if (ids[i] !== sorted[i]) {
      throw new Error(`${label}: expected sorted ascending (first mismatch at index ${i})`);
    }
  }
}

function extractValidSkuIdRegex(rulesSource) {
  const match = rulesSource.match(/function validSkuId\(v\)\s*\{[\s\S]*?v\.matches\('([^']+)'\)/);
  if (!match) throw new Error("validSkuId regex not found in firestore.rules");
  return new RegExp(match[1]);
}

function pinIdsFromCatalog(pinsCatalog) {
  const listed = pinsCatalog.pins.map((p) => p.id);
  const retired = (pinsCatalog.retired ?? []).map((p) => p.id);
  return { listed, retired, all: [...listed, ...retired] };
}

function skuIdsFromCatalogs(storyCatalog, pinsCatalog) {
  const ids = new Set();
  for (const sku of storyCatalog.skus ?? []) {
    if (sku?.skuId) ids.add(sku.skuId);
  }
  for (const sku of pinsCatalog.skus ?? []) {
    if (sku?.skuId) ids.add(sku.skuId);
  }
  for (const pin of pinsCatalog.retired ?? []) {
    if (pin?.id) ids.add(pin.id);
  }
  return ids;
}

/**
 * Resolution index aligned with frontend/src/data/collectibles.js (existence only).
 */
function buildSkuResolutionIndex(storyCatalog, pinsCatalog) {
  const collectiblesById = Object.create(null);
  for (const card of storyCatalog.storyCards ?? []) {
    collectiblesById[card.id] = card;
  }
  for (const card of storyCatalog.heralds ?? []) {
    collectiblesById[card.id] = card;
  }
  for (const card of storyCatalog.nonsense?.knownCards ?? []) {
    collectiblesById[card.id] = card;
  }
  for (const pin of pinsCatalog.pins ?? []) {
    collectiblesById[pin.id] = pin;
  }
  for (const pin of pinsCatalog.retired ?? []) {
    collectiblesById[pin.id] = pin;
  }

  const skusById = Object.create(null);
  for (const sku of storyCatalog.skus ?? []) {
    skusById[sku.skuId] = sku;
  }
  for (const sku of pinsCatalog.skus ?? []) {
    skusById[sku.skuId] = sku;
  }
  for (const pin of pinsCatalog.retired ?? []) {
    skusById[pin.id] = { skuId: pin.id, cardId: pin.id, finish: null };
  }

  return {
    getCollectibleRecord(cardId) {
      return collectiblesById[cardId] ?? null;
    },
    getSkuRecord(skuId) {
      const sku = skusById[skuId];
      if (!sku) return null;
      return {
        ...sku,
        card: collectiblesById[sku.cardId] ?? null,
      };
    },
    isRetiredPinId(id) {
      return (pinsCatalog.retired ?? []).some((p) => p.id === id);
    },
  };
}

function optionalFunctionsCatalogPath(kind) {
  const rel = `functions/data/${path.basename(CATALOG_REL_PATHS[kind])}`;
  const abs = path.join(ROOT, rel);
  return fs.existsSync(abs) ? rel : null;
}

function assertByteIdenticalCatalogSurfaces(kind) {
  const pairs = [...CROSS_SURFACE_TARGETS[kind]];
  const functionsRel = optionalFunctionsCatalogPath(kind);
  if (functionsRel) {
    const frontendRel = kind === "pins" ? CATALOG_REL_PATHS.pins : CATALOG_REL_PATHS.story;
    pairs.push([frontendRel, functionsRel]);
  }
  const canonical = readUtf8(pairs[0][0]);
  for (const [left, right] of pairs) {
    const rightBytes = readUtf8(right);
    if (rightBytes !== canonical) {
      throw new Error(
        `Catalog drift: ${left} and ${right} differ (${rightBytes.length} vs ${canonical.length} bytes)`,
      );
    }
  }
}

function gitRefAvailable(ref) {
  const r = spawnSync("git", ["rev-parse", "--verify", ref], {
    cwd: ROOT,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  });
  return r.status === 0;
}

function gitShowText(ref, repoRelativePath) {
  const r = spawnSync("git", ["show", `${ref}:${repoRelativePath}`], {
    cwd: ROOT,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  if (r.status !== 0) return null;
  return r.stdout;
}

function loadCatalogsAtGitRef(ref) {
  const storyText = gitShowText(ref, CATALOG_REL_PATHS.story);
  const pinsText = gitShowText(ref, CATALOG_REL_PATHS.pins);
  if (!storyText || !pinsText) return null;
  return {
    story: JSON.parse(storyText),
    pins: JSON.parse(pinsText),
  };
}

function loadLedgerAtGitRef(ref) {
  const text = gitShowText(ref, "scripts/data/known-sku-ids.json");
  if (!text) return null;
  const doc = JSON.parse(text);
  if (!Array.isArray(doc.skuIds)) return null;
  return doc;
}

function pinsWithImages(pinsCatalog) {
  const out = [];
  for (const pin of [...(pinsCatalog.pins ?? []), ...(pinsCatalog.retired ?? [])]) {
    if (Number.isInteger(pin.image) && pin.image > 0) out.push(pin);
  }
  return out;
}

function catalogIdsForMaps(pinsCatalog) {
  return new Set(pinIdsFromCatalog(pinsCatalog).all);
}

function listPinWebpFilesOnDisk() {
  if (!fs.existsSync(PIN_IMAGES_DIR)) return [];
  return fs
    .readdirSync(PIN_IMAGES_DIR)
    .filter((name) => WEBP_NAME_RE.test(name))
    .map((name) => path.join(PIN_IMAGES_DIR, name));
}

module.exports = {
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
  gitShowText,
  loadCatalogsAtGitRef,
  loadLedgerAtGitRef,
  pinsWithImages,
  catalogIdsForMaps,
  listPinWebpFilesOnDisk,
};
