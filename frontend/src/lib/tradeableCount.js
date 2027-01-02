/** @typedef {'dun' | 'foil' | 'pins' | null} TradeLane */

// tradeable-count-sync-begin
const DEFAULT_MATCH_KEEP = 1;
const MIN_MATCH_KEEP = 1;
const MAX_MATCH_KEEP = 3;

export function laneForSkuId(skuId) {
  if (typeof skuId !== "string" || !skuId) {
    return null;
  }

  const tokens = skuId.split("-");
  if (tokens[0] === "PIN") {
    return "pins";
  }
  if (tokens.includes("FOIL")) {
    return "foil";
  }
  if (tokens.includes("DUN")) {
    return "dun";
  }
  return null;
}

export function normalizeMatchKeepMatches(value) {
  const source = value && typeof value === "object" ? value : {};
  const normalizeLane = (laneValue) => {
    if (typeof laneValue !== "number" || !Number.isFinite(laneValue)) {
      return DEFAULT_MATCH_KEEP;
    }
    const count = Math.floor(laneValue);
    if (count < MIN_MATCH_KEEP || count > MAX_MATCH_KEEP) {
      return DEFAULT_MATCH_KEEP;
    }
    return count;
  };
  return {
    dun: normalizeLane(source.dun),
    foil: normalizeLane(source.foil),
    pins: normalizeLane(source.pins),
  };
}

export function normalizeMatchKeepRelaxed(value, defaults = {}) {
  const source = value && typeof value === "object" ? value : {};
  const dun = source.dun ?? defaults.dun ?? DEFAULT_MATCH_KEEP;
  const foil = source.foil ?? defaults.foil ?? DEFAULT_MATCH_KEEP;
  const pins = source.pins ?? defaults.pins ?? DEFAULT_MATCH_KEEP;
  return { dun, foil, pins };
}

function hasOwn(obj, key) {
  return Object.hasOwn(obj, key);
}

/**
 * Whether Firestore (or an in-memory row) carries a real stored tradeQuantity integer.
 * @param {{ tradeQuantity?: unknown, data?: object }} entry
 */
export function hasStoredTradeQuantity(entry) {
  const data = entry?.data ?? entry ?? {};
  if (!hasOwn(data, "tradeQuantity")) {
    return false;
  }
  const raw = data.tradeQuantity;
  if (raw === undefined) {
    return false;
  }
  return true;
}

/**
 * @param {unknown} raw
 * @param {number} owned
 * @returns {number | undefined} undefined = use automatic behavior
 */
export function resolveExplicitTradeQuantity(raw, owned) {
  if (raw === undefined) {
    return undefined;
  }
  if (typeof raw !== "number" || !Number.isFinite(raw) || raw !== Math.floor(raw)) {
    return 0;
  }
  if (raw < 0 || raw > 999) {
    return 0;
  }
  const cappedOwned = Math.max(0, Math.floor(owned));
  return Math.min(cappedOwned, raw);
}

/**
 * @param {{ tradeQuantity?: unknown }} entry
 * @param {number} owned
 */
export function readEffectiveTradeQuantity(entry, owned) {
  /** @type {{ tradeQuantity?: unknown, data?: { tradeQuantity?: unknown } }} */
  const source = entry ?? {};
  const data = source.data ?? source;
  if (!hasStoredTradeQuantity(entry)) {
    return undefined;
  }
  return resolveExplicitTradeQuantity(data.tradeQuantity, owned);
}

function normalizeTradeFlag(value) {
  return value === "iso" || value === "uft" ? value : null;
}

function keepForLane(prefs, lane, keepMode, defaults) {
  const matchKeep =
    keepMode === "matches"
      ? normalizeMatchKeepMatches(prefs?.matchKeep)
      : normalizeMatchKeepRelaxed(prefs?.matchKeep, defaults);
  if (!lane) {
    return DEFAULT_MATCH_KEEP;
  }
  return matchKeep[lane] ?? DEFAULT_MATCH_KEEP;
}

/**
 * @param {{
 *   owned: number,
 *   tradeFlag?: string | null,
 *   tradeQuantity?: unknown,
 *   skuId?: string,
 *   lane?: TradeLane,
 * }} entry
 * @param {{ matchKeep?: object }} prefs
 * @param {{ keepMode?: 'matches' | 'relaxed', keepDefaults?: object }} [options]
 */
export function getTradeableCount(entry, prefs, options = {}) {
  const owned = Math.max(0, Math.floor(entry?.owned ?? 0));
  const lane = entry?.lane !== undefined ? entry.lane : laneForSkuId(entry?.skuId ?? "");
  const flag = normalizeTradeFlag(entry?.tradeFlag);
  const keep = keepForLane(prefs, lane, options.keepMode ?? "matches", options.keepDefaults);
  const explicit = readEffectiveTradeQuantity(entry, owned);
  if (explicit !== undefined) {
    return explicit;
  }

  const normalExtras = owned - keep;
  if (flag === "uft" && owned >= 1) {
    return Math.max(0, Math.max(1, normalExtras));
  }
  return Math.max(0, normalExtras);
}

/**
 * Whether a SKU belongs in the match "extras" set for a user.
 */
export function isSkuOfferedForTrade(entry, prefs, options = {}) {
  const owned = Math.max(0, Math.floor(entry?.owned ?? 0));
  const explicit = readEffectiveTradeQuantity(entry, owned);
  if (explicit !== undefined) {
    return explicit > 0;
  }

  const lane = entry?.lane !== undefined ? entry.lane : laneForSkuId(entry?.skuId ?? "");
  const flag = normalizeTradeFlag(entry?.tradeFlag);
  const keep = keepForLane(prefs, lane, options.keepMode ?? "matches", options.keepDefaults);
  return owned > keep || (flag === "uft" && owned >= 1);
}

/**
 * UFT tag when a flagged or explicit offer wouldn't be a normal extra.
 */
export function shouldAttachUftTag(entry, prefs, options = {}) {
  const owned = Math.max(0, Math.floor(entry?.owned ?? 0));
  const lane = entry?.lane !== undefined ? entry.lane : laneForSkuId(entry?.skuId ?? "");
  const flag = normalizeTradeFlag(entry?.tradeFlag);
  const keep = keepForLane(prefs, lane, options.keepMode ?? "matches", options.keepDefaults);
  const normalExtras = owned - keep;
  const explicit = readEffectiveTradeQuantity(entry, owned);
  if (explicit !== undefined) {
    return explicit > 0 && normalExtras <= 0;
  }
  return flag === "uft" && owned >= 1 && normalExtras <= 0;
}

/**
 * Whether a collection document should participate in per-SKU trade aggregation.
 * @param {{ quantity?: number, tradeFlag?: string, tradeQuantity?: unknown, data?: object }} entry
 */
export function collectionDocIncludedInSkuAggregation(entry) {
  const data = entry?.data ?? entry ?? {};
  if (hasOwn(data, "tradeQuantity")) {
    return true;
  }
  const rawQty = data.quantity ?? entry?.quantity;
  const quantity =
    typeof rawQty === "number" && Number.isFinite(rawQty) ? Math.max(0, Math.floor(rawQty)) : 0;
  const tradeFlag = normalizeTradeFlag(data.tradeFlag ?? entry?.tradeFlag);
  return quantity > 0 || Boolean(tradeFlag);
}

/**
 * Pick explicit tradeQuantity when duplicate docs exist: lowest doc id wins.
 * @param {Array<{ id: string, data?: object }>} docs
 */
export function pickExplicitTradeQuantityFromDocs(docs) {
  const withExplicit = (docs ?? [])
    .filter((docRow) => docRow?.id && hasStoredTradeQuantity(docRow.data ?? docRow))
    .sort((a, b) => String(a.id).localeCompare(String(b.id)));
  if (withExplicit.length === 0) {
    return undefined;
  }
  const winner = withExplicit[0];
  const source = winner.data ?? winner;
  return source.tradeQuantity;
}

/**
 * @param {Array<{ id?: string, ownerUid?: string, skuId?: string, quantity?: number, tradeFlag?: string, tradeQuantity?: number, data?: object }>} docs
 */
export function aggregateSkuTradeEntryFromDocs(docs) {
  let owned = 0;
  let tradeFlag = null;
  const normalized = (docs ?? []).map((row) => ({
    id: row.id ?? "",
    data: row.data ?? row,
  }));

  for (const row of normalized) {
    const quantity = row.data?.quantity;
    if (typeof quantity === "number" && Number.isFinite(quantity)) {
      owned += Math.max(0, Math.floor(quantity));
    }
    const nextFlag = normalizeTradeFlag(row.data?.tradeFlag);
    if (nextFlag === "iso") {
      tradeFlag = "iso";
    } else if (nextFlag === "uft" && tradeFlag !== "iso") {
      tradeFlag = "uft";
    }
  }

  owned = Math.max(0, owned);
  const skuId =
    normalized.find((row) => typeof row.data?.skuId === "string" && row.data.skuId.trim())?.data
      ?.skuId ?? "";
  const explicitRaw = pickExplicitTradeQuantityFromDocs(normalized);
  const entry = { owned, tradeFlag, skuId: skuId.trim() };
  if (explicitRaw !== undefined) {
    entry.tradeQuantity = explicitRaw;
  }
  return entry;
}

/**
 * @param {Array<{ id?: string, tradeQuantity?: unknown }>} entries
 * @param {(entry: object) => string | null | undefined} resolveSkuId
 */
export function buildExplicitTradeQuantityBySku(entries, resolveSkuId) {
  const docsBySku = new Map();
  for (const entry of entries ?? []) {
    const skuId = resolveSkuId(entry);
    if (!skuId) {
      continue;
    }
    const key = String(skuId).trim().toUpperCase();
    if (!docsBySku.has(key)) {
      docsBySku.set(key, []);
    }
    const docIndex = /** @type {{ __docIndex?: number }} */ (entry).__docIndex;
    const docRow = {
      id:
        typeof entry?.id === "string" && entry.id.trim().length > 0
          ? entry.id
          : typeof docIndex === "number"
            ? `__noid-${docIndex}`
            : "",
    };
    if (hasStoredTradeQuantity(entry)) {
      const wrapped = /** @type {{ tradeQuantity?: number, data?: { tradeQuantity?: number } }} */ (
        entry ?? {}
      );
      const source = wrapped.data ?? wrapped;
      docRow.tradeQuantity = source.tradeQuantity;
    }
    docsBySku.get(key).push(docRow);
  }

  const explicitBySku = new Map();
  for (const [skuId, docs] of docsBySku.entries()) {
    const raw = pickExplicitTradeQuantityFromDocs(docs);
    if (raw !== undefined) {
      explicitBySku.set(skuId, raw);
    }
  }
  return explicitBySku;
}

export function clampTradeQuantityForWrite(nextQuantity, tradeQuantity) {
  if (tradeQuantity === undefined) {
    return undefined;
  }
  if (typeof tradeQuantity !== "number" || !Number.isFinite(tradeQuantity)) {
    return 0;
  }
  const owned = Math.max(0, Math.floor(nextQuantity));
  return Math.min(owned, Math.max(0, Math.floor(tradeQuantity)));
}
// tradeable-count-sync-end
