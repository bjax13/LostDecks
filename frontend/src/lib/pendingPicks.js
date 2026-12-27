import {
  ownedQuantityFromEntry,
  resolveCollectionEntrySkuId,
} from "../pages/Collection/utils/collectionEntrySku.js";

const STORAGE_KEY = "pendingPinPicks";
const VERSION = 1;
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function normalizeQuantities(raw) {
  if (!isPlainObject(raw)) {
    return null;
  }
  /** @type {Record<string, number>} */
  const quantities = {};
  for (const [skuId, value] of Object.entries(raw)) {
    if (typeof skuId !== "string" || !skuId.trim()) {
      continue;
    }
    const qty =
      typeof value === "number" && Number.isFinite(value)
        ? Math.max(0, Math.floor(value))
        : Number.NaN;
    if (!Number.isFinite(qty)) {
      continue;
    }
    quantities[skuId.trim().toUpperCase()] = qty;
  }
  return quantities;
}

function readStorage() {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeStorage(value) {
  try {
    window.localStorage.setItem(STORAGE_KEY, value);
    return true;
  } catch {
    return false;
  }
}

function removeStorage() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

const PENDING_FLOWS = new Set(["quick_pins", "manual_review", "collectibles_add"]);

/** @param {unknown} raw */
export function normalizePendingPickSource(raw) {
  if (!isPlainObject(raw)) {
    return {};
  }
  const source = /** @type {Record<string, unknown>} */ (/** @type {object} */ (raw));
  const flow =
    typeof source.flow === "string" && PENDING_FLOWS.has(source.flow) ? source.flow : undefined;
  const returnTo =
    typeof source.returnTo === "string" &&
    source.returnTo.startsWith("/") &&
    !source.returnTo.startsWith("//")
      ? source.returnTo
      : undefined;
  return {
    utm_source: typeof source.utm_source === "string" ? source.utm_source : null,
    utm_campaign: typeof source.utm_campaign === "string" ? source.utm_campaign : null,
    ...(flow ? { flow } : {}),
    ...(returnTo ? { returnTo } : {}),
    ...(source.chasmFriends === true ? { chasmFriends: true } : {}),
  };
}

/**
 * @param {Record<string, number>} left
 * @param {Record<string, number>} right
 */
export function mergePickQuantitiesMax(left, right) {
  const merged = { ...left };
  for (const [skuId, qty] of Object.entries(right ?? {})) {
    const key = typeof skuId === "string" ? skuId.trim().toUpperCase() : "";
    if (!key) continue;
    const next = typeof qty === "number" && Number.isFinite(qty) ? Math.max(0, Math.floor(qty)) : 0;
    if (next <= 0) continue;
    merged[key] = Math.max(merged[key] ?? 0, next);
  }
  return merged;
}

/**
 * @param {Record<string, number> | null | undefined} existing
 * @param {Record<string, number> | null | undefined} incoming
 */
function mergePendingSource(existing, incoming) {
  const base = normalizePendingPickSource(existing);
  const next = normalizePendingPickSource(incoming);
  return normalizePendingPickSource({
    ...base,
    ...next,
    utm_source: base.utm_source ?? next.utm_source,
    utm_campaign: base.utm_campaign ?? next.utm_campaign,
    chasmFriends: base.chasmFriends === true || next.chasmFriends === true,
  });
}

/**
 * @param {Record<string, number>} quantities
 * @param {object} [source]
 * @param {{ merge?: "max" | "replace" }} [options]
 * @returns {boolean}
 */
export function savePendingPicks(quantities, source = {}, { merge = "max" } = {}) {
  const normalized = normalizeQuantities(quantities);
  if (!normalized || Object.keys(normalized).length === 0) {
    return false;
  }
  const existing = loadPendingPicks();
  const mergedQuantities =
    existing && merge === "max"
      ? mergePickQuantitiesMax(existing.quantities, normalized)
      : normalized;
  const payload = {
    version: VERSION,
    savedAt: Date.now(),
    source: mergePendingSource(existing?.source, source),
    quantities: mergedQuantities,
  };
  return writeStorage(JSON.stringify(payload));
}

/**
 * Signed-out collectibles “+”: bump the pending quantity for one SKU by 1.
 *
 * @param {string} skuId
 * @param {object} [source]
 * @returns {boolean}
 */
export function bumpPendingPick(skuId, source = {}) {
  const key = typeof skuId === "string" ? skuId.trim().toUpperCase() : "";
  if (!key) {
    return false;
  }
  const existing = loadPendingPicks();
  const quantities = { ...(existing?.quantities ?? {}) };
  quantities[key] = (quantities[key] ?? 0) + 1;
  const payload = {
    version: VERSION,
    savedAt: Date.now(),
    source: mergePendingSource(existing?.source, source),
    quantities,
  };
  return writeStorage(JSON.stringify(payload));
}

/**
 * @param {{ now?: number }} [options]
 * @returns {{ version: number, savedAt: number, source: object, quantities: Record<string, number> } | null}
 */
export function loadPendingPicks({ now = Date.now() } = {}) {
  const raw = readStorage();
  if (!raw) {
    return null;
  }

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    removeStorage();
    return null;
  }

  if (!isPlainObject(parsed) || parsed.version !== VERSION) {
    removeStorage();
    return null;
  }

  const savedAt = typeof parsed.savedAt === "number" ? parsed.savedAt : Number.NaN;
  if (!Number.isFinite(savedAt) || now - savedAt > MAX_AGE_MS) {
    removeStorage();
    return null;
  }

  const quantities = normalizeQuantities(parsed.quantities);
  if (!quantities) {
    removeStorage();
    return null;
  }

  return {
    version: VERSION,
    savedAt,
    source: normalizePendingPickSource(parsed.source),
    quantities,
  };
}

/**
 * @param {{ source?: object }} pending
 * @param {import("react-router-dom").NavigateFunction} navigate
 */
export function navigateAfterPendingPicksApply(pending, navigate) {
  const flow = pending?.source?.flow ?? "quick_pins";
  if (flow === "manual_review") {
    if (pending?.source?.chasmFriends) {
      navigate("/getting-started?pins=chasmfriends&saved=1", {
        replace: true,
        state: { chasmSaved: true },
      });
      return;
    }
    navigate("/collections", { replace: true, state: { onboardingComplete: true } });
    return;
  }
  if (flow === "collectibles_add") {
    const returnTo =
      typeof pending?.source?.returnTo === "string" ? pending.source.returnTo : "/collectibles";
    navigate(returnTo, { replace: true });
    return;
  }
  navigate("/matches?welcome=1", { replace: true });
}

/** @returns {boolean} */
export function clearPendingPicks() {
  return removeStorage();
}

/**
 * Build bulk-import rows only where the pick raises quantity above existing.
 * Never emits 0 and never lowers a quantity.
 *
 * @param {Record<string, number>} picks
 * @param {Array<{ skuId?: string, quantity?: number, count?: number, copies?: number, total?: number }>} existingEntries
 * @returns {Array<{ skuId: string, quantity: number }>}
 */
export function mergePickRows(picks, existingEntries = []) {
  const existingBySku = new Map();
  for (const entry of existingEntries ?? []) {
    const skuId = resolveCollectionEntrySkuId(entry);
    if (!skuId) continue;
    const qty = ownedQuantityFromEntry(entry);
    existingBySku.set(skuId, (existingBySku.get(skuId) ?? 0) + qty);
  }

  const rows = [];
  for (const [skuId, rawPick] of Object.entries(picks ?? {})) {
    const key = typeof skuId === "string" ? skuId.trim().toUpperCase() : "";
    if (!key) continue;
    const picked =
      typeof rawPick === "number" && Number.isFinite(rawPick)
        ? Math.max(0, Math.floor(rawPick))
        : 0;
    if (picked <= 0) continue;
    const existingQty = existingBySku.get(key) ?? 0;
    if (picked > existingQty) {
      rows.push({ skuId: key, quantity: picked });
    }
  }
  return rows;
}
