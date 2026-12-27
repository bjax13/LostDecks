#!/usr/bin/env node
/**
 * Crop pin photos from source images, emit 96/320/800 WebPs, update pin-images.json,
 * optionally regenerate the catalog, and build a verification contact sheet.
 *
 * Usage:
 *   node scripts/import-pin-photos.js --manifest scripts/data/pin-photo-import-manifest.json
 *   node scripts/import-pin-photos.js --manifest batch.json --bump   # reshoot: bump ?v= cache key
 *   node scripts/import-pin-photos.js --manifest full.json --prune  # drop pins not in manifest
 *   node scripts/import-pin-photos.js --contact-sheet-from-webp /path/sheet.png
 *   node scripts/import-pin-photos.js --manifest batch.json --contact-sheet-from-webp /path/sheet.png
 */
const sharp = require("sharp");
const fs = require("node:fs");
const fsp = require("node:fs/promises");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const ROOT = path.resolve(__dirname, "..");
const OUT_DIR = path.join(ROOT, "frontend/public/pin-images");
const IMAGE_MAP_PATH = path.join(ROOT, "scripts/data/pin-images.json");
const CATALOG_PATH = path.join(ROOT, "frontend/src/storyData/pins-catalog.json");
const WEBP_SIZES = [96, 320, 800];
const DEFAULT_MIN_LONG_EDGE = 96;
const PAD_RGBA = { r: 0, g: 0, b: 0, alpha: 0 };

function parseArgs(argv) {
  const opts = {
    manifest: null,
    dryRun: false,
    contactSheet: null,
    contactSheetFromWebp: null,
    version: 1,
    versionExplicit: false,
    minLongEdge: DEFAULT_MIN_LONG_EDGE,
    generateCatalog: true,
    prune: false,
    bump: false,
  };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--manifest") opts.manifest = argv[++i];
    else if (a === "--dry-run") opts.dryRun = true;
    else if (a === "--contact-sheet") opts.contactSheet = argv[++i];
    else if (a === "--contact-sheet-from-webp") opts.contactSheetFromWebp = argv[++i];
    else if (a === "--version") {
      opts.version = Number(argv[++i]);
      opts.versionExplicit = true;
    } else if (a === "--min-long-edge") opts.minLongEdge = Number(argv[++i]);
    else if (a === "--no-generate-catalog") opts.generateCatalog = false;
    else if (a === "--prune") opts.prune = true;
    else if (a === "--bump") opts.bump = true;
    else if (a === "--help" || a === "-h") process.exit(0);
    else throw new Error(`Unknown argument: ${a}`);
  }
  if (opts.bump && opts.versionExplicit) {
    throw new Error(
      "Cannot use --bump together with --version; use --bump to increment or --version N to set a target version.",
    );
  }
  if (opts.versionExplicit && (!Number.isInteger(opts.version) || opts.version < 1)) {
    throw new Error("--version must be a positive integer");
  }
  return opts;
}

function clampExtract(meta, extract) {
  const W = meta.width;
  const H = meta.height;
  const l = Math.max(0, Math.round(extract.left));
  const t = Math.max(0, Math.round(extract.top));
  let w = Math.max(1, Math.round(extract.width));
  let h = Math.max(1, Math.round(extract.height));
  if (l + w > W) w = W - l;
  if (t + h > H) h = H - t;
  return { left: l, top: t, width: w, height: h };
}

/** Load image with EXIF orientation applied; all geometry uses the oriented bitmap. */
async function loadOrientedSource(filePath) {
  const buffer = await sharp(filePath).rotate().toBuffer();
  const meta = await sharp(buffer).metadata();
  return { buffer, meta };
}

function squareSidePixels(meta, sizeFrac) {
  const base = Math.min(meta.width, meta.height);
  return sizeFrac * base;
}

/** Resolve manifest box to a square extract in oriented pixel space. */
function squareExtractFromBox(meta, box) {
  if (box.cx != null && box.cy != null && box.size != null) {
    const side = squareSidePixels(meta, box.size);
    return clampExtract(meta, {
      left: box.cx * meta.width - side / 2,
      top: box.cy * meta.height - side / 2,
      width: side,
      height: side,
    });
  }
  if (box.left != null && box.top != null && box.width != null && box.height != null) {
    const side = Math.max(box.width, box.height);
    const cx = box.left + box.width / 2;
    const cy = box.top + box.height / 2;
    return clampExtract(meta, {
      left: cx - side / 2,
      top: cy - side / 2,
      width: side,
      height: side,
    });
  }
  const W = meta.width;
  const H = meta.height;
  const left = (box.x0 ?? 0) * W;
  const top = (box.y0 ?? 0) * H;
  const w = ((box.x1 ?? 1) - (box.x0 ?? 0)) * W;
  const h = ((box.y1 ?? 1) - (box.y0 ?? 0)) * H;
  const side = Math.max(w, h);
  const cx = left + w / 2;
  const cy = top + h / 2;
  return clampExtract(meta, { left: cx - side / 2, top: cy - side / 2, width: side, height: side });
}

async function extractSquareCrop(orientedBuffer, meta, box) {
  const region = squareExtractFromBox(meta, box);
  let cropped = await sharp(orientedBuffer).extract(region).toBuffer();
  const cm = await sharp(cropped).metadata();
  if (cm.width !== cm.height) {
    const side = Math.max(cm.width, cm.height);
    cropped = await sharp(cropped)
      .resize(side, side, { fit: "contain", background: PAD_RGBA })
      .png()
      .toBuffer();
  }
  return cropped;
}

async function makeSquareWebps(pinId, squareBuffer, outDir, dryRun) {
  const meta = await sharp(squareBuffer).metadata();
  const longEdge = Math.max(meta.width, meta.height);
  for (const size of WEBP_SIZES) {
    const outPath = path.join(outDir, `${pinId}-${size}.webp`);
    if (dryRun) continue;
    await sharp(squareBuffer)
      .resize(size, size, { fit: "fill" })
      .webp({ quality: 75 })
      .toFile(outPath);
  }
  return { longEdge };
}

function loadCatalogNames() {
  const raw = JSON.parse(fs.readFileSync(CATALOG_PATH, "utf8"));
  const names = new Map();
  for (const p of raw.pins ?? []) {
    if (p.id) names.set(p.id, p.name ?? p.id);
  }
  return names;
}

function escapeXml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function buildContactSheet(entries, outPath, tileSize = 220) {
  const cols = 4;
  const labelH = 72;
  const rowH = tileSize + labelH;
  const rows = Math.ceil(entries.length / cols);
  const width = cols * tileSize;
  const height = rows * rowH;
  const composites = [];

  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = col * tileSize;
    const y = row * rowH;
    const thumb = await sharp(e.previewBuffer)
      .resize(tileSize, tileSize, {
        fit: "contain",
        background: { r: 32, g: 32, b: 32, alpha: 1 },
      })
      .png()
      .toBuffer();
    composites.push({ input: thumb, left: x, top: y });
    const title = e.pinId;
    const sub = (e.name ?? "").slice(0, 42);
    const src = (e.sourceLabel ?? e.source ?? "").slice(0, 56);
    const svg = `<svg width="${tileSize}" height="${labelH}" xmlns="http://www.w3.org/2000/svg">
      <rect width="100%" height="100%" fill="#f5f5f5"/>
      <text x="6" y="18" font-family="sans-serif" font-size="13" font-weight="bold" fill="#111">${escapeXml(title)}</text>
      <text x="6" y="36" font-family="sans-serif" font-size="11" fill="#333">${escapeXml(sub)}</text>
      <text x="6" y="54" font-family="sans-serif" font-size="9" fill="#666">${escapeXml(src)}</text>
    </svg>`;
    composites.push({
      input: Buffer.from(svg),
      left: x,
      top: y + tileSize,
    });
  }

  await fsp.mkdir(path.dirname(outPath), { recursive: true });
  await sharp({
    create: {
      width,
      height,
      channels: 4,
      background: { r: 255, g: 255, b: 255, alpha: 1 },
    },
  })
    .composite(composites)
    .png()
    .toFile(outPath);
}

async function buildContactSheetFromWebp(pinEntries, outPath, tileSize = 220) {
  const withBuffers = [];
  for (const e of pinEntries) {
    const webpPath = path.join(OUT_DIR, `${e.pinId}-320.webp`);
    if (!fs.existsSync(webpPath)) {
      throw new Error(`Missing committed WebP: ${webpPath}`);
    }
    withBuffers.push({
      ...e,
      previewBuffer: await fsp.readFile(webpPath),
    });
  }
  await buildContactSheet(withBuffers, outPath, tileSize);
}

function collectManifestPinIds(manifest) {
  const ids = [];
  for (const grid of manifest.grids ?? []) ids.push(...grid.pinIds);
  for (const box of manifest.boxes ?? []) ids.push(box.pinId);
  return ids;
}

/** Version for an imported pin: explicit --version, else bump/keep/default for new pins. */
function resolveImportVersion(previousVersion, { bump, defaultVersion, explicitVersion }) {
  if (explicitVersion != null) {
    return explicitVersion;
  }
  const prev =
    typeof previousVersion === "number" && Number.isInteger(previousVersion) ? previousVersion : 0;
  if (prev > 0) {
    return bump ? prev + 1 : prev;
  }
  return defaultVersion;
}

/** Merge processed pins into pin-images.json; optional prune makes manifest the full truth. */
function applyPinImageMap(imageMap, { manifestIds, processed, opts }) {
  if (!imageMap.pins) imageMap.pins = {};
  const processedIds = new Set(processed.map((p) => p.pinId));

  if (opts.prune) {
    for (const key of Object.keys(imageMap.pins)) {
      if (!manifestIds.includes(key)) delete imageMap.pins[key];
    }
    for (const id of manifestIds) {
      if (!processedIds.has(id)) delete imageMap.pins[id];
    }
  }

  for (const p of processed) {
    imageMap.pins[p.pinId] = resolveImportVersion(imageMap.pins[p.pinId], {
      bump: opts.bump,
      defaultVersion: opts.version,
      explicitVersion: opts.versionExplicit ? opts.version : null,
    });
  }
  return imageMap;
}

async function pruneOrphanWebps(outDir, keepPinIds) {
  const existing = await fsp.readdir(outDir);
  for (const f of existing) {
    const m = /^(.+)-(96|320|800)\.webp$/.exec(f);
    if (!m) continue;
    if (!keepPinIds.has(m[1])) {
      await fsp.unlink(path.join(outDir, f));
      console.log(`Removed orphan WebP ${f}`);
    }
  }
}

function readManifest(manifestPath) {
  const resolved = path.isAbsolute(manifestPath) ? manifestPath : path.join(ROOT, manifestPath);
  return JSON.parse(fs.readFileSync(resolved, "utf8"));
}

function planJobs(manifest, sourceBase) {
  const planned = [];
  for (const grid of manifest.grids ?? []) {
    throw new Error(
      `Grid source ${grid.source} is deprecated; use per-pin square boxes with cx/cy/size`,
    );
  }
  for (const box of manifest.boxes ?? []) {
    const filePath = path.join(sourceBase, box.source);
    if (!fs.existsSync(filePath)) throw new Error(`Missing source: ${filePath}`);
    planned.push({
      pinId: box.pinId,
      source: box.source,
      sourceLabel: box.sourceLabel ?? box.source,
      box: box.box,
      filePath,
    });
  }
  return planned;
}

async function main() {
  const opts = parseArgs(process.argv);

  if (opts.contactSheetFromWebp) {
    const imageMap = JSON.parse(await fsp.readFile(IMAGE_MAP_PATH, "utf8"));
    const catalogNames = loadCatalogNames();
    let pinIds = Object.keys(imageMap.pins ?? {}).filter((id) => imageMap.pins[id] > 0);
    if (opts.manifest) {
      const manifest = readManifest(opts.manifest);
      const manifestSet = new Set(collectManifestPinIds(manifest));
      pinIds = pinIds.filter((id) => manifestSet.has(id));
    }
    pinIds.sort();
    const entries = pinIds.map((pinId) => ({
      pinId,
      name: catalogNames.get(pinId) ?? pinId,
      sourceLabel: "frontend/public/pin-images/{id}-320.webp",
    }));
    await buildContactSheetFromWebp(entries, opts.contactSheetFromWebp);
    console.log(`Wrote contact sheet from committed 320px WebPs: ${opts.contactSheetFromWebp}`);
    return;
  }

  if (!opts.manifest) throw new Error("--manifest or --contact-sheet-from-webp is required");
  const manifestPath = path.isAbsolute(opts.manifest)
    ? opts.manifest
    : path.join(ROOT, opts.manifest);
  const manifest = JSON.parse(await fsp.readFile(manifestPath, "utf8"));
  const sourceBase = path.join(ROOT, manifest.sourceBase ?? "scripts/.import-work/sources");
  const catalogNames = loadCatalogNames();
  const manifestIds = collectManifestPinIds(manifest);
  const planned = planJobs(manifest, sourceBase);

  const seen = new Set();
  for (const p of planned) {
    if (seen.has(p.pinId)) throw new Error(`Duplicate pin in manifest: ${p.pinId}`);
    seen.add(p.pinId);
  }

  const orientedCache = new Map();
  async function orientedFor(filePath) {
    if (!orientedCache.has(filePath))
      orientedCache.set(filePath, await loadOrientedSource(filePath));
    return orientedCache.get(filePath);
  }

  const processed = [];
  const skipped = [];
  if (!opts.dryRun) await fsp.mkdir(OUT_DIR, { recursive: true });

  for (const job of planned) {
    const { buffer, meta } = await orientedFor(job.filePath);
    const previewBuffer = await extractSquareCrop(buffer, meta, job.box);
    const cm = await sharp(previewBuffer).metadata();
    const longEdge = Math.max(cm.width, cm.height);
    if (longEdge < opts.minLongEdge) {
      skipped.push({ ...job, reason: `crop long edge ${longEdge}px < ${opts.minLongEdge}` });
      continue;
    }
    const name = catalogNames.get(job.pinId);
    if (!name) {
      skipped.push({ ...job, reason: "pin id not in catalog" });
      continue;
    }
    await makeSquareWebps(job.pinId, previewBuffer, OUT_DIR, opts.dryRun);
    processed.push({
      pinId: job.pinId,
      name,
      source: job.source,
      sourceLabel: job.sourceLabel,
      longEdge,
      previewBuffer,
    });
    console.log(`OK ${job.pinId} (${name}) from ${job.source} [${longEdge}px]`);
  }

  if (!opts.dryRun) {
    const imageMap = JSON.parse(await fsp.readFile(IMAGE_MAP_PATH, "utf8"));
    applyPinImageMap(imageMap, { manifestIds, processed, opts });
    await fsp.writeFile(IMAGE_MAP_PATH, `${JSON.stringify(imageMap, null, 2)}\n`);

    if (opts.prune) {
      await pruneOrphanWebps(OUT_DIR, new Set(processed.map((p) => p.pinId)));
    }

    if (processed.length && opts.generateCatalog) {
      const r = spawnSync("npm", ["run", "generate:pins-catalog"], {
        cwd: ROOT,
        stdio: "inherit",
      });
      if (r.status !== 0) process.exit(r.status ?? 1);
      const sync = spawnSync("npm", ["run", "sync-catalog", "--prefix", "mobile"], {
        cwd: ROOT,
        stdio: "inherit",
      });
      if (sync.status !== 0) process.exit(sync.status ?? 1);
    }
  }

  if (opts.contactSheet && processed.length) {
    await buildContactSheet(processed, opts.contactSheet);
    console.log(`Wrote contact sheet: ${opts.contactSheet}`);
    const reportPath = opts.contactSheet.replace(/\.png$/i, "-report.json");
    await fsp.writeFile(
      reportPath,
      JSON.stringify(
        {
          imported: processed.map((p) => ({
            pinId: p.pinId,
            name: p.name,
            source: p.source,
            sourceLabel: p.sourceLabel,
            cropLongEdgePx: p.longEdge,
          })),
          skipped,
        },
        null,
        2,
      ),
    );
  }

  console.log(`Imported ${processed.length} pins.`);
  if (skipped.length) console.log(`Skipped ${skipped.length} pins.`);
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}

module.exports = {
  clampExtract,
  loadOrientedSource,
  squareExtractFromBox,
  extractSquareCrop,
  squareSidePixels,
  makeSquareWebps,
  parseArgs,
  resolveImportVersion,
  applyPinImageMap,
  pruneOrphanWebps,
};
