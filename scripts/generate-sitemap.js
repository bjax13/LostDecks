#!/usr/bin/env node

const fs = require("node:fs");
const path = require("node:path");
const { buildSitemapPaths } = require("./sitemapPaths.js");

const SITE_URL = "https://shardstash.web.app";
const DIST_DIR = process.env.SITEMAP_DIST_DIR
  ? path.resolve(process.env.SITEMAP_DIST_DIR)
  : path.resolve(__dirname, "../frontend/dist");
const OUT_PATH = path.join(DIST_DIR, "sitemap.xml");

function escapeXml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function buildSitemapXml(urlPaths) {
  const body = urlPaths
    .map((pathname) => {
      const loc = `${SITE_URL}${pathname === "/" ? "/" : pathname}`;
      return `  <url>\n    <loc>${escapeXml(loc)}</loc>\n  </url>`;
    })
    .join("\n");

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    body,
    "</urlset>",
    "",
  ].join("\n");
}

function main() {
  if (!fs.existsSync(DIST_DIR)) {
    console.error(`generate-sitemap: missing build output at ${DIST_DIR} (run vite build first)`);
    process.exit(1);
  }
  const paths = buildSitemapPaths();
  fs.writeFileSync(OUT_PATH, buildSitemapXml(paths), "utf8");
  console.log(`Wrote ${paths.length} URLs to ${OUT_PATH}`);
}

main();
