// @ts-nocheck
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ownedQuantityFromEntry, resolveCollectionEntrySkuId } from "./collectionEntrySku";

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

async function readStorage() {
  try {
    return await AsyncStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

async function writeStorage(value) {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, value);
    return true;
  } catch {
    return false;
  }
}

async function removeStorage() {
  try {
    await AsyncStorage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

export async function savePendingPicks(quantities, source = {}) {
  const normalized = normalizeQuantities(quantities);
  if (!normalized) {
    return false;
  }
  const payload = {
    version: VERSION,
    savedAt: Date.now(),
    source: {
      utm_source: typeof source.utm_source === "string" ? source.utm_source : null,
      utm_campaign: typeof source.utm_campaign === "string" ? source.utm_campaign : null,
    },
    quantities: normalized,
  };
  return writeStorage(JSON.stringify(payload));
}

export async function loadPendingPicks({ now = Date.now() } = {}) {
  const raw = await readStorage();
  if (!raw) {
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    await removeStorage();
    return null;
  }

  if (!isPlainObject(parsed) || parsed.version !== VERSION) {
    await removeStorage();
    return null;
  }

  const savedAt = typeof parsed.savedAt === "number" ? parsed.savedAt : Number.NaN;
  if (!Number.isFinite(savedAt) || now - savedAt > MAX_AGE_MS) {
    await removeStorage();
    return null;
  }

  const quantities = normalizeQuantities(parsed.quantities);
  if (!quantities) {
    await removeStorage();
    return null;
  }

  return {
    version: VERSION,
    savedAt,
    source: isPlainObject(parsed.source) ? parsed.source : {},
    quantities,
  };
}

export async function clearPendingPicks() {
  return removeStorage();
}

export function mergePickRows(picks, existingEntries: unknown[] = []) {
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
