#!/usr/bin/env node
/**
 * Crop pin photos from source images, emit 96/320/800 WebPs, update pin-images.json,
 * optionally regenerate the catalog, and build a verification contact sheet.
 *
 * Usage:
 *   node scripts/import-pin-photos.js --manifest scripts/data/pin-photo-import-manifest.json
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
const DEFAULT_MIN_LONG_EDGE = 120;

function parseArgs(argv) {
  const opts = {
    manifest: null,
    dryRun: false,
    contactSheet: null,
    version: 1,
    minLongEdge: DEFAULT_MIN_LONG_EDGE,
    generateCatalog: true,
  };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--manifest") opts.manifest = argv[++i];
    else if (a === "--dry-run") opts.dryRun = true;
    else if (a === "--contact-sheet") opts.contactSheet = argv[++i];
    else if (a === "--version") opts.version = Number(argv[++i]);
    else if (a === "--min-long-edge") opts.minLongEdge = Number(argv[++i]);
    else if (a === "--no-generate-catalog") opts.generateCatalog = false;
    else if (a === "--help" || a === "-h") process.exit(0);
    else throw new Error(`Unknown argument: ${a}`);
  }
  if (!opts.manifest) throw new Error("--manifest is required");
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

function regionPixels(meta, region) {
  const W = meta.width;
  const H = meta.height;
  return {
    left: (region.x0 ?? 0) * W,
    top: (region.y0 ?? 0) * H,
    width: ((region.x1 ?? 1) - (region.x0 ?? 0)) * W,
    height: ((region.y1 ?? 1) - (region.y0 ?? 0)) * H,
  };
}

function boxPixels(meta, box) {
  if (box.left != null && box.top != null && box.width != null && box.height != null) {
    return box;
  }
  const W = meta.width;
  const H = meta.height;
  return {
    left: (box.x0 ?? 0) * W,
    top: (box.y0 ?? 0) * H,
    width: ((box.x1 ?? box.x0 + 0.1) - (box.x0 ?? 0)) * W,
    height: ((box.y1 ?? box.y0 + 0.1) - (box.y0 ?? 0)) * H,
  };
}

function gridCellPixels(meta, region, col, cols, padFrac = 0.08) {
  const { left: rLeft, top: rTop, width: rW, height: rH } = regionPixels(meta, region);
  const cellW = rW / cols;
  const cx = rLeft + col * cellW;
  const padX = cellW * padFrac;
  const padY = rH * padFrac;
  return clampExtract(meta, {
    left: cx + padX,
    top: rTop + padY,
    width: cellW - 2 * padX,
    height: rH - 2 * padY,
  });
}

async function cropToBuffer(filePath, extract) {
  const meta = await sharp(filePath).metadata();
  const region = clampExtract(meta, extract);
  return sharp(filePath).rotate().extract(region).toBuffer();
}

async function makeSquareWebps(pinId, srcBuffer, outDir, dryRun) {
  const meta = await sharp(srcBuffer).metadata();
  const longEdge = Math.max(meta.width, meta.height);
  for (const size of WEBP_SIZES) {
    const outPath = path.join(outDir, `${pinId}-${size}.webp`);
    if (dryRun) continue;
    await sharp(srcBuffer)
      .rotate()
      .resize(size, size, {
        fit: "contain",
        background: { r: 255, g: 255, b: 255, alpha: 1 },
      })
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
        background: { r: 245, g: 245, b: 245, alpha: 1 },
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

async function main() {
  const opts = parseArgs(process.argv);
  const manifestPath = path.isAbsolute(opts.manifest)
    ? opts.manifest
    : path.join(ROOT, opts.manifest);
  const manifest = JSON.parse(await fsp.readFile(manifestPath, "utf8"));
  const sourceBase = path.join(ROOT, manifest.sourceBase ?? "scripts/.import-work/sources");
  const catalogNames = loadCatalogNames();
  const planned = [];

  for (const grid of manifest.grids ?? []) {
    const filePath = path.join(sourceBase, grid.source);
    if (!fs.existsSync(filePath)) throw new Error(`Missing source: ${filePath}`);
    const meta = await sharp(filePath).metadata();
    const cols = grid.pinIds.length;
    for (let col = 0; col < cols; col++) {
      planned.push({
        pinId: grid.pinIds[col],
        source: grid.source,
        sourceLabel: grid.sourceLabel ?? grid.source,
        extract: gridCellPixels(meta, grid.region, col, cols, grid.padFrac ?? 0.08),
        filePath,
      });
    }
  }

  for (const box of manifest.boxes ?? []) {
    const filePath = path.join(sourceBase, box.source);
    if (!fs.existsSync(filePath)) throw new Error(`Missing source: ${filePath}`);
    const meta = await sharp(filePath).metadata();
    planned.push({
      pinId: box.pinId,
      source: box.source,
      sourceLabel: box.sourceLabel ?? box.source,
      extract: clampExtract(meta, boxPixels(meta, box.box)),
      filePath,
    });
  }

  const seen = new Set();
  for (const p of planned) {
    if (seen.has(p.pinId)) throw new Error(`Duplicate pin in manifest: ${p.pinId}`);
    seen.add(p.pinId);
  }

  const processed = [];
  const skipped = [];
  if (!opts.dryRun) await fsp.mkdir(OUT_DIR, { recursive: true });

  for (const job of planned) {
    const previewBuffer = await cropToBuffer(job.filePath, job.extract);
    const meta = await sharp(previewBuffer).metadata();
    const longEdge = Math.max(meta.width, meta.height);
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

  if (!opts.dryRun && processed.length) {
    const imageMap = JSON.parse(await fsp.readFile(IMAGE_MAP_PATH, "utf8"));
    for (const p of processed) imageMap.pins[p.pinId] = opts.version;
    await fsp.writeFile(IMAGE_MAP_PATH, `${JSON.stringify(imageMap, null, 2)}\n`);
    if (opts.generateCatalog) {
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
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
