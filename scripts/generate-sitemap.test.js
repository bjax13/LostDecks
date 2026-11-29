const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { before, describe, test } = require("node:test");
const {
  STATIC_SITEMAP_PATHS,
  buildSitemapPaths,
  loadCatalogSkuPaths,
  resetCatalogSkuPathsCacheForTests,
} = require("./sitemapPaths.js");

const ROOT = path.resolve(__dirname, "..");

describe("sitemapPaths", () => {
  before(() => {
    resetCatalogSkuPathsCacheForTests();
  });

  test("static routes exclude private and per-user paths", () => {
    assert.deepEqual(STATIC_SITEMAP_PATHS, [
      "/",
      "/about",
      "/collectibles",
      "/getting-started",
      "/privacy",
      "/terms",
    ]);
    const joined = STATIC_SITEMAP_PATHS.join("\n");
    assert.doesNotMatch(joined, /\/account/);
    assert.doesNotMatch(joined, /\/collections/);
    assert.doesNotMatch(joined, /\/matches/);
    assert.doesNotMatch(joined, /\/auth/);
    assert.doesNotMatch(joined, /\/admin/);
    assert.doesNotMatch(joined, /\/t\//);
  });

  test("catalog SKU paths match all SKUs in bundled JSON", () => {
    const storyPath = path.join(ROOT, "frontend/src/storyData/storydeck-lt24-with-skus.json");
    const pinsPath = path.join(ROOT, "frontend/src/storyData/pins-catalog.json");
    const story = JSON.parse(fs.readFileSync(storyPath, "utf8"));
    const pins = JSON.parse(fs.readFileSync(pinsPath, "utf8"));
    const expectedSkuCount = story.skus.length + pins.skus.length;

    const catalogPaths = loadCatalogSkuPaths();
    assert.equal(catalogPaths.length, expectedSkuCount);
    assert.equal(new Set(catalogPaths).size, expectedSkuCount);
  });

  test("buildSitemapPaths combines static routes and catalog pages", () => {
    const all = buildSitemapPaths();
    assert.equal(all.length, STATIC_SITEMAP_PATHS.length + loadCatalogSkuPaths().length);
    assert.ok(all.every((entry) => typeof entry === "string" && entry.startsWith("/")));
  });
});

describe("generate-sitemap CLI", () => {
  test("writes sitemap.xml into the Vite dist folder", () => {
    const tmpDist = fs.mkdtempSync(path.join(os.tmpdir(), "shardstash-dist-"));
    fs.writeFileSync(path.join(tmpDist, "index.html"), "<!DOCTYPE html><html></html>");

    execFileSync(process.execPath, [path.join(ROOT, "scripts/generate-sitemap.js")], {
      cwd: ROOT,
      env: { ...process.env, SITEMAP_DIST_DIR: tmpDist },
      stdio: "pipe",
    });

    const out = path.join(tmpDist, "sitemap.xml");
    assert.ok(fs.existsSync(out));
    const xml = fs.readFileSync(out, "utf8");
    assert.match(xml, /^<\?xml version="1\.0" encoding="UTF-8"\?>/);
    assert.match(xml, /https:\/\/shardstash\.web\.app\/collectibles\/LT24-ELS-01/);
    assert.match(xml, /https:\/\/shardstash\.web\.app\/collectibles\/PIN-CF-/);
    assert.match(xml, /<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);

    fs.rmSync(tmpDist, { recursive: true, force: true });
  });
});
