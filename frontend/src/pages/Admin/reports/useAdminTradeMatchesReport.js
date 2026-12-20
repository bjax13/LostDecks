import { httpsCallable } from "firebase/functions";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getSkuRecord } from "../../../data/collectibles";
import { functions } from "../../../lib/firebase";
import { filterAndSortAdminTradeMatchPairs } from "./filterAdminTradeMatchPairs";

/**
 * @param {boolean} enabled
 * @param {Array<{ uid: string; displayName?: string; email?: string }>} collectors
 */
export function useAdminTradeMatchesReport(enabled, collectors) {
  const [pairs, setPairs] = useState([]);
  const [excludedUids, setExcludedUids] = useState([]);
  const [truncated, setTruncated] = useState(false);
  const [totalPairCount, setTotalPairCount] = useState(0);
  const [loading, setLoading] = useState(Boolean(enabled));
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [accountUidFilter, setAccountUidFilter] = useState("");
  const loadGenerationRef = useRef(0);

  const collectorsByUid = useMemo(() => {
    const map = new Map();
    for (const collector of collectors) {
      if (typeof collector?.uid === "string" && collector.uid) {
        map.set(collector.uid, collector);
      }
    }
    return map;
  }, [collectors]);

  const displayNameForUid = useCallback(
    (uid) => {
      const collector = collectorsByUid.get(uid);
      const displayName =
        typeof collector?.displayName === "string" && collector.displayName.trim()
          ? collector.displayName.trim()
          : "";
      return displayName || uid;
    },
    [collectorsByUid],
  );

  const displayNameForSku = useCallback((skuId) => {
    const skuInfo = getSkuRecord(skuId);
    return skuInfo?.card?.displayName ?? skuId;
  }, []);

  const loadReport = useCallback(async ({ initial = false, accountUid = "" } = {}) => {
    const generation = loadGenerationRef.current + 1;
    loadGenerationRef.current = generation;

    if (!functions) {
      if (generation !== loadGenerationRef.current) {
        return;
      }
      setPairs([]);
      setError(new Error("Firebase is not configured."));
      setLoading(false);
      return;
    }

    if (initial) {
      setLoading(true);
    } else {
      setRefreshing(true);
    }
    setError(null);

    try {
      const callable = httpsCallable(functions, "getAdminTradeMatchesReport");
      const payload = accountUid.trim() ? { accountUid: accountUid.trim() } : {};
      const result = await callable(payload);
      if (generation !== loadGenerationRef.current) {
        return;
      }
      const data = /** @type {{
        pairs?: unknown,
        excludedUids?: unknown,
        truncated?: unknown,
        totalPairCount?: unknown,
      }} */ (result?.data ?? {});
      const nextPairs = Array.isArray(data?.pairs) ? data.pairs : [];
      setPairs(nextPairs);
      setExcludedUids(Array.isArray(data?.excludedUids) ? data.excludedUids : []);
      setTruncated(Boolean(data?.truncated));
      setTotalPairCount(
        typeof data?.totalPairCount === "number" && Number.isFinite(data.totalPairCount)
          ? data.totalPairCount
          : nextPairs.length,
      );
    } catch (err) {
      if (generation === loadGenerationRef.current) {
        console.error("Failed to load admin trade matches report", err);
        setError(err instanceof Error ? err : new Error("Failed to load trade matches report."));
      }
    }
    if (generation === loadGenerationRef.current) {
      if (initial) {
        setLoading(false);
      } else {
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!enabled) {
      setPairs([]);
      setExcludedUids([]);
      setLoading(false);
      setRefreshing(false);
      setError(null);
      return undefined;
    }

    loadReport({ initial: true, accountUid: accountUidFilter });
    return undefined;
  }, [enabled, loadReport, accountUidFilter]);

  const refresh = useCallback(
    () => loadReport({ initial: false, accountUid: accountUidFilter }),
    [accountUidFilter, loadReport],
  );

  return {
    pairs,
    excludedUids,
    truncated,
    totalPairCount,
    loading,
    refreshing,
    error,
    accountUidFilter,
    setAccountUidFilter,
    refresh,
    displayNameForUid,
    displayNameForSku,
    filterAndSortPairs: (filters, sort) =>
      filterAndSortAdminTradeMatchPairs(pairs, filters, sort, displayNameForUid),
  };
}
