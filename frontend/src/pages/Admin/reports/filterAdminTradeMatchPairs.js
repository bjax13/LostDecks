/**
 * @param {Array<{ leftUid: string; rightUid: string; matchCount: number; lanes: object[] }>} pairs
 * @param {{ accountUid?: string; search?: string; minMatchCount?: number }} filters
 * @param {{ key?: string; direction?: string }} sort
 * @param {(uid: string) => string} displayNameForUid
 */
export function filterAndSortAdminTradeMatchPairs(
  pairs,
  { accountUid = "", search = "", minMatchCount = 0 } = {},
  { key = "matchCount", direction = "desc" } = {},
  displayNameForUid = (uid) => uid,
) {
  const trimmedAccount = typeof accountUid === "string" ? accountUid.trim() : "";
  const trimmedSearch = typeof search === "string" ? search.trim().toLowerCase() : "";
  const minCount = Number.isFinite(minMatchCount) ? Math.max(0, Math.floor(minMatchCount)) : 0;
  const sortDir = direction === "asc" ? 1 : -1;

  const filtered = pairs.filter((pair) => {
    if (pair.matchCount < minCount) {
      return false;
    }
    if (trimmedAccount && pair.leftUid !== trimmedAccount && pair.rightUid !== trimmedAccount) {
      return false;
    }
    if (!trimmedSearch) {
      return true;
    }
    const haystack = [
      displayNameForUid(pair.leftUid),
      displayNameForUid(pair.rightUid),
      pair.leftUid,
      pair.rightUid,
      ...collectSkuIds(pair),
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(trimmedSearch);
  });

  return filtered.slice().sort((a, b) => {
    if (key === "left") {
      return sortDir * displayNameForUid(a.leftUid).localeCompare(displayNameForUid(b.leftUid));
    }
    if (key === "right") {
      return sortDir * displayNameForUid(a.rightUid).localeCompare(displayNameForUid(b.rightUid));
    }
    if (key === "pair") {
      const aPair = `${a.leftUid}|${a.rightUid}`;
      const bPair = `${b.leftUid}|${b.rightUid}`;
      return sortDir * aPair.localeCompare(bPair);
    }

    return sortDir * (a.matchCount - b.matchCount);
  });
}

/**
 * @param {{ lanes?: Array<{ leftCanSend?: object[]; rightCanSend?: object[] }> }} pair
 */
function collectSkuIds(pair) {
  const skuIds = [];
  for (const lane of pair.lanes ?? []) {
    for (const item of [...(lane.leftCanSend ?? []), ...(lane.rightCanSend ?? [])]) {
      const skuId = typeof item?.skuId === "string" ? item.skuId : "";
      if (skuId) {
        skuIds.push(skuId);
      }
    }
  }
  return skuIds;
}

export const ADMIN_TRADE_MATCHES_PAGE_SIZE = 25;

/**
 * @param {object[]} rows
 * @param {number} page
 * @param {number} [pageSize]
 */
export function paginateAdminTradeMatchRows(rows, page, pageSize = ADMIN_TRADE_MATCHES_PAGE_SIZE) {
  const safePage = Number.isFinite(page) && page >= 0 ? Math.floor(page) : 0;
  const safeSize =
    Number.isFinite(pageSize) && pageSize > 0
      ? Math.min(100, Math.floor(pageSize))
      : ADMIN_TRADE_MATCHES_PAGE_SIZE;
  const start = safePage * safeSize;
  return {
    rows: rows.slice(start, start + safeSize),
    page: safePage,
    pageSize: safeSize,
    totalPages: Math.max(1, Math.ceil(rows.length / safeSize)),
    totalRows: rows.length,
    hasPrevious: start > 0,
    hasNext: start + safeSize < rows.length,
  };
}
