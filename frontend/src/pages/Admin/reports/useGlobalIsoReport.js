import { collection, getDocs, onSnapshot, query, where } from "firebase/firestore";
import { useCallback, useEffect, useMemo, useState } from "react";
import { getSkuRecord } from "../../../data/collectibles";
import { db } from "../../../lib/firebase";
import {
  excludeUidFromIsoReport,
  loadIsoReportExcludedUids,
  unexcludeUidFromIsoReport,
} from "./adminReportsConfig";
import { aggregateGlobalIsoReport, filterAndSortIsoReportRows } from "./aggregateIsoReport";

/**
 * @param {boolean} enabled
 * @param {Array<{ uid: string; displayName?: string; email?: string }>} collectors
 */
export function useGlobalIsoReport(enabled, collectors) {
  const [isoEntries, setIsoEntries] = useState([]);
  const [excludedUids, setExcludedUids] = useState([]);
  const [loading, setLoading] = useState(Boolean(enabled));
  const [error, setError] = useState(null);
  const [configBusy, setConfigBusy] = useState(false);

  useEffect(() => {
    if (!enabled) {
      setIsoEntries([]);
      setExcludedUids([]);
      setLoading(false);
      setError(null);
      return undefined;
    }

    if (!db) {
      setIsoEntries([]);
      setExcludedUids([]);
      setLoading(false);
      setError(new Error("Firebase is not configured."));
      return undefined;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    const isoQuery = query(collection(db, "collections"), where("tradeFlag", "==", "iso"));

    const unsubscribe = onSnapshot(
      isoQuery,
      async (snapshot) => {
        if (cancelled) {
          return;
        }
        const nextEntries = snapshot.docs.map((snapshotDoc) => snapshotDoc.data());
        setIsoEntries(nextEntries);
        try {
          const excluded = await loadIsoReportExcludedUids();
          if (!cancelled) {
            setExcludedUids(excluded);
            setLoading(false);
          }
        } catch (err) {
          if (!cancelled) {
            setError(err instanceof Error ? err : new Error("Failed to load report settings."));
            setLoading(false);
          }
        }
      },
      (err) => {
        if (!cancelled) {
          console.error("Failed to load ISO collection entries", err);
          setError(err instanceof Error ? err : new Error("Failed to load ISO entries."));
          setLoading(false);
        }
      },
    );

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [enabled]);

  const collectorsByUid = useMemo(() => {
    const map = new Map();
    for (const collector of collectors) {
      if (typeof collector?.uid === "string" && collector.uid) {
        map.set(collector.uid, collector);
      }
    }
    return map;
  }, [collectors]);

  const aggregatedRows = useMemo(
    () => aggregateGlobalIsoReport(isoEntries, collectorsByUid, excludedUids),
    [isoEntries, collectorsByUid, excludedUids],
  );

  const displayNameForSku = useCallback((skuId) => {
    const skuInfo = getSkuRecord(skuId);
    return skuInfo?.card?.displayName ?? skuId;
  }, []);

  const excludeAccount = useCallback(async (uid) => {
    setConfigBusy(true);
    try {
      await excludeUidFromIsoReport(uid);
      const excluded = await loadIsoReportExcludedUids();
      setExcludedUids(excluded);
    } finally {
      setConfigBusy(false);
    }
  }, []);

  const unexcludeAccount = useCallback(async (uid) => {
    setConfigBusy(true);
    try {
      await unexcludeUidFromIsoReport(uid);
      const excluded = await loadIsoReportExcludedUids();
      setExcludedUids(excluded);
    } finally {
      setConfigBusy(false);
    }
  }, []);

  return {
    rows: aggregatedRows,
    excludedUids,
    loading,
    error,
    configBusy,
    displayNameForSku,
    filterAndSortRows: (filters, sort) =>
      filterAndSortIsoReportRows(aggregatedRows, displayNameForSku, filters, sort),
    excludeAccount,
    unexcludeAccount,
  };
}

/** @returns {Promise<boolean>} true when ISO query would fail for this client */
export async function probeIsoReportAccess() {
  if (!db) {
    return false;
  }
  try {
    await getDocs(query(collection(db, "collections"), where("tradeFlag", "==", "iso")));
    return true;
  } catch {
    return false;
  }
}
