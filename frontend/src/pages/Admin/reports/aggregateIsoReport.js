/**
 * @param {Iterable<string>} excludedUids
 * @param {Map<string, { uid: string; displayName?: string; email?: string }>} collectorsByUid
 * @param {Array<{ ownerUid?: string; skuId?: string }>} isoEntries
 */
export function aggregateGlobalIsoReport(isoEntries, collectorsByUid, excludedUids) {
  const excluded = new Set(
    [...excludedUids].filter((uid) => typeof uid === "string" && uid.trim().length > 0),
  );
  /** @type {Map<string, { skuId: string; accounts: Array<{ uid: string; displayName: string; email: string }> }>} */
  const bySku = new Map();

  for (const entry of isoEntries) {
    const ownerUid = typeof entry?.ownerUid === "string" ? entry.ownerUid : "";
    const skuId = typeof entry?.skuId === "string" ? entry.skuId : "";
    if (!ownerUid || !skuId || excluded.has(ownerUid)) {
      continue;
    }

    let bucket = bySku.get(skuId);
    if (!bucket) {
      bucket = { skuId, accounts: [] };
      bySku.set(skuId, bucket);
    }

    const collector = collectorsByUid.get(ownerUid);
    const displayName =
      (typeof collector?.displayName === "string" && collector.displayName.trim()) ||
      (typeof collector?.email === "string" && collector.email.trim()) ||
      ownerUid;
    const email = typeof collector?.email === "string" ? collector.email : "";

    if (!bucket.accounts.some((account) => account.uid === ownerUid)) {
      bucket.accounts.push({ uid: ownerUid, displayName, email });
    }
  }

  const rows = [...bySku.values()].map((row) => ({
    skuId: row.skuId,
    count: row.accounts.length,
    accounts: row.accounts.sort((a, b) =>
      a.displayName.localeCompare(b.displayName, undefined, { sensitivity: "base" }),
    ),
  }));

  rows.sort((a, b) => {
    if (b.count !== a.count) {
      return b.count - a.count;
    }
    return a.skuId.localeCompare(b.skuId);
  });

  return rows;
}

/**
 * @param {Array<{ skuId: string; displayName?: string; count: number }>} rows
 * @param {{ search?: string; minCount?: number }} filters
 * @param {{ key: 'count' | 'name' | 'skuId'; direction: 'asc' | 'desc' }} sort
 */
export function filterAndSortIsoReportRows(rows, displayNameForSku, filters, sort) {
  const search = typeof filters?.search === "string" ? filters.search.trim().toLowerCase() : "";
  const minCount =
    typeof filters?.minCount === "number" && Number.isFinite(filters.minCount)
      ? Math.max(0, Math.floor(filters.minCount))
      : 0;

  let next = rows;
  if (minCount > 0) {
    next = next.filter((row) => row.count >= minCount);
  }
  if (search) {
    next = next.filter((row) => {
      const label = (displayNameForSku(row.skuId) || row.skuId).toLowerCase();
      return label.includes(search) || row.skuId.toLowerCase().includes(search);
    });
  }

  const key = sort?.key ?? "count";
  const direction = sort?.direction === "asc" ? 1 : -1;

  return [...next].sort((a, b) => {
    let cmp = 0;
    if (key === "count") {
      cmp = a.count - b.count;
    } else if (key === "name") {
      const nameA = displayNameForSku(a.skuId) || a.skuId;
      const nameB = displayNameForSku(b.skuId) || b.skuId;
      cmp = nameA.localeCompare(nameB, undefined, { sensitivity: "base" });
    } else {
      cmp = a.skuId.localeCompare(b.skuId);
    }
    if (cmp === 0) {
      cmp = a.skuId.localeCompare(b.skuId);
    }
    return cmp * direction;
  });
}
