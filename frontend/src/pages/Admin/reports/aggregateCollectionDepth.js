import { getSkuRecord, isRetiredPinId } from "../../../data/collectibles";
import { normalizeQuantity } from "../../Collection/collectionPresentation.jsx";
import { resolveCollectionEntrySkuId } from "../../Collection/utils/collectionEntrySku";
import {
  DEPTH_HISTOGRAM_BUCKETS,
  getCatalogDepthTotals,
  histogramBucketForDistinctCount,
} from "./catalogDepthTotals";

/**
 * @param {Record<string, unknown>} entry
 */
function entryCountsForDepth(entry) {
  const ownerUid = typeof entry?.ownerUid === "string" ? entry.ownerUid.trim() : "";
  const skuId =
    resolveCollectionEntrySkuId(entry) ??
    (typeof entry?.skuId === "string" ? entry.skuId.trim() : "");
  if (!ownerUid || !skuId) {
    return null;
  }

  const quantity = Math.max(0, normalizeQuantity(entry));
  if (quantity <= 0) {
    return null;
  }

  const skuRecord = getSkuRecord(skuId);
  if (!skuRecord) {
    return null;
  }

  const isPin = skuId.startsWith("PIN-");
  if (isPin && (isRetiredPinId(skuId) || isRetiredPinId(skuRecord.cardId))) {
    return null;
  }

  return {
    ownerUid,
    skuId,
    isPin,
  };
}

/**
 * @param {Iterable<{ ownerUid?: string; skuId?: string }>} entries
 * @param {Iterable<string>} excludedUids
 */
export function buildPerOwnerDepthStats(entries, excludedUids = []) {
  const excluded = new Set(
    [...excludedUids].filter((uid) => typeof uid === "string" && uid.trim().length > 0),
  );
  /** @type {Map<string, { cardSkus: Set<string>; pinSkus: Set<string>; catalogSkus: Set<string> }>} */
  const byOwner = new Map();

  for (const entry of entries) {
    const counted = entryCountsForDepth(entry);
    if (!counted || excluded.has(counted.ownerUid)) {
      continue;
    }

    let bucket = byOwner.get(counted.ownerUid);
    if (!bucket) {
      bucket = { cardSkus: new Set(), pinSkus: new Set(), catalogSkus: new Set() };
      byOwner.set(counted.ownerUid, bucket);
    }

    bucket.catalogSkus.add(counted.skuId);
    if (counted.isPin) {
      bucket.pinSkus.add(counted.skuId);
    } else {
      bucket.cardSkus.add(counted.skuId);
    }
  }

  return byOwner;
}

/**
 * @param {number} owned
 * @param {number} total
 */
export function catalogOwnedPercent(owned, total) {
  if (!Number.isFinite(total) || total <= 0) {
    return null;
  }
  const clampedOwned = Number.isFinite(owned) ? Math.max(0, owned) : 0;
  return Math.min(100, Math.round((clampedOwned / total) * 1000) / 10);
}

/**
 * @param {Array<{ uid: string; displayName?: string; email?: string }>} collectors
 * @param {Iterable<{ ownerUid?: string; skuId?: string }>} entries
 * @param {Iterable<string>} excludedUids
 */
export function aggregateCollectionDepthReport(collectors, entries, excludedUids = []) {
  const catalog = getCatalogDepthTotals();
  const excluded = new Set(
    [...excludedUids].filter((uid) => typeof uid === "string" && uid.trim().length > 0),
  );
  const perOwner = buildPerOwnerDepthStats(entries, excludedUids);

  const rows = [];

  for (const collector of collectors) {
    const uid = typeof collector?.uid === "string" ? collector.uid.trim() : "";
    if (!uid || excluded.has(uid)) {
      continue;
    }

    const stats = perOwner.get(uid) ?? {
      cardSkus: new Set(),
      pinSkus: new Set(),
      catalogSkus: new Set(),
    };
    const distinctCatalogSkus = stats.catalogSkus.size;
    const cardSkusOwned = stats.cardSkus.size;
    const pinSkusOwned = stats.pinSkus.size;
    const displayName =
      (typeof collector.displayName === "string" && collector.displayName.trim()) || uid;
    const email = typeof collector.email === "string" ? collector.email : "";

    rows.push({
      uid,
      displayName,
      email,
      distinctCatalogSkus,
      catalogPercent: catalogOwnedPercent(distinctCatalogSkus, catalog.totalCatalogSkus),
      cardSkusOwned,
      cardSkusTotal: catalog.totalCardSkus,
      pinSkusOwned,
      pinSkusTotal: catalog.totalPinSkus,
      histogramBucket: histogramBucketForDistinctCount(distinctCatalogSkus).label,
    });
  }

  rows.sort((a, b) =>
    a.displayName.localeCompare(b.displayName, undefined, { sensitivity: "base" }),
  );

  return { rows, catalog, excludedCount: excluded.size };
}

/**
 * @param {Array<{ distinctCatalogSkus: number }>} rows
 */
export function buildDepthHistogram(rows) {
  /** @type {Map<string, { label: string; count: number }>} */
  const bucketCounts = new Map(
    DEPTH_HISTOGRAM_BUCKETS.map((bucket) => [bucket.label, { label: bucket.label, count: 0 }]),
  );

  for (const row of rows) {
    const bucket = histogramBucketForDistinctCount(row.distinctCatalogSkus);
    const slot = bucketCounts.get(bucket.label);
    if (slot) {
      slot.count += 1;
    }
  }

  return [...bucketCounts.values()];
}

/**
 * @param {ReturnType<typeof aggregateCollectionDepthReport>['rows']} rows
 * @param {{ search?: string }} filters
 * @param {{ key: 'distinct' | 'catalogPercent' | 'cards' | 'pins' | 'name'; direction: 'asc' | 'desc' }} sort
 */
export function filterAndSortCollectionDepthRows(rows, filters, sort) {
  const search = typeof filters?.search === "string" ? filters.search.trim().toLowerCase() : "";
  let next = rows;

  if (search) {
    next = next.filter((row) => {
      return (
        row.displayName.toLowerCase().includes(search) ||
        row.email.toLowerCase().includes(search) ||
        row.uid.toLowerCase().includes(search)
      );
    });
  }

  const key = sort?.key ?? "distinct";
  const direction = sort?.direction === "asc" ? 1 : -1;

  return [...next].sort((a, b) => {
    let cmp = 0;
    if (key === "name") {
      cmp = a.displayName.localeCompare(b.displayName, undefined, { sensitivity: "base" });
    } else if (key === "catalogPercent") {
      cmp = (a.catalogPercent ?? -1) - (b.catalogPercent ?? -1);
    } else if (key === "cards") {
      cmp = a.cardSkusOwned - b.cardSkusOwned;
    } else if (key === "pins") {
      cmp = a.pinSkusOwned - b.pinSkusOwned;
    } else {
      cmp = a.distinctCatalogSkus - b.distinctCatalogSkus;
    }

    if (cmp === 0) {
      cmp = a.displayName.localeCompare(b.displayName, undefined, { sensitivity: "base" });
    }
    return cmp * direction;
  });
}
