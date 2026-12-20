import { ADMIN_REPORT_TOP_N } from "./adminReportsConfig";

export { ADMIN_REPORT_TOP_N };

/**
 * @param {Iterable<string>} excludedUids
 */
export function buildReportExcludedUidSet(excludedUids) {
  return new Set(
    [...excludedUids].filter((uid) => typeof uid === "string" && uid.trim().length > 0),
  );
}

/**
 * @param {Array<{ ownerUid?: string; skuId?: string }>} entries
 * @param {Set<string>} excluded
 */
export function aggregateOwnedSkuCounts(entries, excluded) {
  /** @type {Map<string, Set<string>>} */
  const ownersBySku = new Map();

  for (const entry of entries) {
    const ownerUid = typeof entry?.ownerUid === "string" ? entry.ownerUid : "";
    const skuId = typeof entry?.skuId === "string" ? entry.skuId : "";
    if (!ownerUid || !skuId || excluded.has(ownerUid)) {
      continue;
    }

    let owners = ownersBySku.get(skuId);
    if (!owners) {
      owners = new Set();
      ownersBySku.set(skuId, owners);
    }
    owners.add(ownerUid);
  }

  return ownersBySku;
}

/**
 * @param {Array<{ ownerUid?: string; skuId?: string }>} entries
 * @param {Set<string>} excluded
 */
export function aggregateIsoSkuCounts(entries, excluded) {
  return aggregateOwnedSkuCounts(entries, excluded);
}

/**
 * @param {Map<string, Set<string>>} countsBySku
 * @param {number} topN
 */
export function topSkuCountRows(countsBySku, topN) {
  const safeTop = Number.isFinite(topN) ? Math.max(1, Math.floor(topN)) : ADMIN_REPORT_TOP_N;
  const rows = [...countsBySku.entries()].map(([skuId, owners]) => ({
    skuId,
    count: owners.size,
  }));

  rows.sort((a, b) => {
    if (b.count !== a.count) {
      return b.count - a.count;
    }
    return a.skuId.localeCompare(b.skuId);
  });

  return rows.slice(0, safeTop);
}

/**
 * @param {Array<{ ownerUid?: string; skuId?: string; quantity?: number }>} ownedEntries
 * @param {Array<{ ownerUid?: string; skuId?: string }>} isoEntries
 * @param {Iterable<string>} excludedUids
 * @param {number} [topN]
 */
export function buildOwnedVsWantedTopLists(
  ownedEntries,
  isoEntries,
  excludedUids,
  topN = ADMIN_REPORT_TOP_N,
) {
  const excluded = buildReportExcludedUidSet(excludedUids);
  const ownedCounts = aggregateOwnedSkuCounts(ownedEntries, excluded);
  const isoCounts = aggregateIsoSkuCounts(isoEntries, excluded);
  const ownedTop = topSkuCountRows(ownedCounts, topN);
  const isoTop = topSkuCountRows(isoCounts, topN);

  const ownedSkus = new Set(ownedTop.map((row) => row.skuId));
  const isoSkus = new Set(isoTop.map((row) => row.skuId));
  const overlapSkuIds = [...ownedSkus].filter((skuId) => isoSkus.has(skuId));

  return {
    ownedTop,
    isoTop,
    overlapSkuIds,
    totalOwnedSkus: ownedCounts.size,
    totalIsoSkus: isoCounts.size,
  };
}
