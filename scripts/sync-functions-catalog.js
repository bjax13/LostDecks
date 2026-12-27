#!/usr/bin/env node

const { createHash } = require("node:crypto");
const { copyFileSync, existsSync, mkdirSync, readFileSync } = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const sources = [
  "frontend/src/storyData/pins-catalog.json",
  "frontend/src/storyData/storydeck-lt24-with-skus.json",
];
const destDir = path.join(root, "functions", "data");

function sha256(filePath) {
  return createHash("sha256").update(readFileSync(filePath)).digest("hex");
}

mkdirSync(destDir, { recursive: true });

let changed = false;
for (const rel of sources) {
  const src = path.join(root, rel);
  const name = rel.split("/").pop();
  const dest = path.join(destDir, name);
  if (!existsSync(src)) {
    console.error(`Missing source catalog file: ${src}`);
    process.exit(1);
  }
  const before = existsSync(dest) ? sha256(dest) : null;
  copyFileSync(src, dest);
  const after = sha256(dest);
  if (before !== after) {
    changed = true;
    console.log(`Updated ${name}`);
  }
}

if (changed) {
  console.log("Functions catalog synced from frontend (content changed).");
} else {
  console.log("Functions catalog already in sync with frontend.");
}
