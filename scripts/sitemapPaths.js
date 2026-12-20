const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const STORY_DECK_PATH = path.join(ROOT, "frontend/src/storyData/storydeck-lt24-with-skus.json");
const PINS_PATH = path.join(ROOT, "frontend/src/storyData/pins-catalog.json");

/** Public indexable routes (excludes account, collections, matches, auth, admin, /t/). */
const STATIC_SITEMAP_PATHS = [
  "/",
  "/about",
  "/collectibles",
  "/getting-started",
  "/privacy",
  "/terms",
];

function collectibleDetailPath(collectibleId, skuId) {
  const id = typeof collectibleId === "string" ? collectibleId.trim() : "";
  if (!id) {
    return null;
  }
  const sku = typeof skuId === "string" ? skuId.trim() : "";
  if (!sku || sku === id) {
    return `/collectibles/${id}`;
  }
  return `/collectibles/${id}/${sku}`;
}

/** @type {string[] | null} */
let catalogSkuPathsCache = null;

function readCatalogSkuPathsUncached() {
  const dataset = JSON.parse(fs.readFileSync(STORY_DECK_PATH, "utf8"));
  const pins = JSON.parse(fs.readFileSync(PINS_PATH, "utf8"));
  const skus = [...dataset.skus, ...pins.skus];

  const paths = new Set();
  for (const sku of skus) {
    const detailPath = collectibleDetailPath(sku.cardId, sku.skuId);
    if (detailPath) {
      paths.add(detailPath);
    }
  }
  return Array.from(paths).sort();
}

function loadCatalogSkuPaths() {
  if (!catalogSkuPathsCache) {
    catalogSkuPathsCache = readCatalogSkuPathsUncached();
  }
  return catalogSkuPathsCache;
}

function resetCatalogSkuPathsCacheForTests() {
  catalogSkuPathsCache = null;
}

function buildSitemapPaths() {
  return [...STATIC_SITEMAP_PATHS, ...loadCatalogSkuPaths()];
}

module.exports = {
  STATIC_SITEMAP_PATHS,
  buildSitemapPaths,
  collectibleDetailPath,
  loadCatalogSkuPaths,
  resetCatalogSkuPathsCacheForTests,
};
