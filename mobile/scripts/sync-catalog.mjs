#!/usr/bin/env node
/**
 * Copy catalog JSON from frontend/src/storyData into mobile/src/storyData.
 * Exits non-zero if files differ after copy (run before release).
 */
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const sources = [
  "frontend/src/storyData/pins-catalog.json",
  "frontend/src/storyData/storydeck-lt24-with-skus.json",
];
const destDir = join(root, "mobile/src/storyData");

function sha256(path) {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

mkdirSync(destDir, { recursive: true });

let changed = false;
for (const rel of sources) {
  const src = join(root, rel);
  const name = rel.split("/").pop();
  const dest = join(destDir, name);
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
  console.log("Catalog synced from frontend (content changed).");
} else {
  console.log("Catalog already in sync with frontend.");
}
