import { doc, onSnapshot } from "firebase/firestore";
import { useCallback, useEffect, useMemo, useState } from "react";
import { getSkuRecord } from "../../../data/collectibles";
import { db } from "../../../lib/firebase";
import {
  ADMIN_REPORTS_CONFIG_PATH,
  excludeUidFromIsoReport,
  parseIsoReportExcludedUids,
  unexcludeUidFromIsoReport,
} from "./adminReportsConfig";
import { aggregateGlobalIsoReport, filterAndSortIsoReportRows } from "./aggregateIsoReport";
import { fetchAllIsoCollectionEntries } from "./fetchIsoCollectionEntries";

/**
 * @param {boolean} enabled
 * @param {Array<{ uid: string; displayName?: string; email?: string }>} collectors
 */
export function useGlobalIsoReport(enabled, collectors) {
  const [isoEntries, setIsoEntries] = useState([]);
  const [excludedUids, setExcludedUids] = useState([]);
  const [loading, setLoading] = useState(Boolean(enabled));
  const [refreshing, setRefreshing] = useState(false);
  const [isoError, setIsoError] = useState(null);
  const [configSyncError, setConfigSyncError] = useState(null);
  const [configListenerKey, setConfigListenerKey] = useState(0);
  const [configBusy, setConfigBusy] = useState(false);

  const loadIsoEntries = useCallback(async ({ initial = false } = {}) => {
    if (!db) {
      setIsoEntries([]);
      setIsoError(new Error("Firebase is not configured."));
      setLoading(false);
      return;
    }

    if (initial) {
      setLoading(true);
    } else {
      setRefreshing(true);
    }
    setIsoError(null);

    try {
      const nextEntries = await fetchAllIsoCollectionEntries();
      setIsoEntries(nextEntries);
    } catch (err) {
      console.error("Failed to load ISO collection entries", err);
      setIsoError(err instanceof Error ? err : new Error("Failed to load ISO entries."));
    } finally {
      if (initial) {
        setLoading(false);
      } else {
        setRefreshing(false);
      }
    }
  }, []);

  const refresh = useCallback(() => {
    setConfigListenerKey((key) => key + 1);
    return loadIsoEntries({ initial: false });
  }, [loadIsoEntries]);

  useEffect(() => {
    if (!enabled) {
      setIsoEntries([]);
      setExcludedUids([]);
      setLoading(false);
      setRefreshing(false);
      setIsoError(null);
      setConfigSyncError(null);
      return undefined;
    }

    if (!db) {
      setIsoEntries([]);
      setExcludedUids([]);
      setLoading(false);
      setIsoError(new Error("Firebase is not configured."));
      return undefined;
    }

    loadIsoEntries({ initial: true });
    return undefined;
  }, [enabled, loadIsoEntries]);

  // configListenerKey is intentionally included so Refresh reconnects the config listener.
  useEffect(() => {
    if (!enabled || !db) {
      return undefined;
    }

    void configListenerKey;
    const configRef = doc(db, ...ADMIN_REPORTS_CONFIG_PATH);
    const unsubscribe = onSnapshot(
      configRef,
      (snapshot) => {
        setExcludedUids(parseIsoReportExcludedUids(snapshot.data()?.isoReportExcludedUids));
        setConfigSyncError(null);
      },
      (err) => {
        console.error("Failed to load ISO report exclusion settings", err);
        setConfigSyncError(
          err instanceof Error ? err : new Error("Failed to load report exclusion settings."),
        );
      },
    );

    return () => unsubscribe();
  }, [enabled, configListenerKey]);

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
    } finally {
      setConfigBusy(false);
    }
  }, []);

  const unexcludeAccount = useCallback(async (uid) => {
    setConfigBusy(true);
    try {
      await unexcludeUidFromIsoReport(uid);
    } finally {
      setConfigBusy(false);
    }
  }, []);

  return {
    rows: aggregatedRows,
    excludedUids,
    loading,
    refreshing,
    isoError,
    configSyncError,
    configBusy,
    refresh,
    displayNameForSku,
    filterAndSortRows: (filters, sort) =>
      filterAndSortIsoReportRows(aggregatedRows, displayNameForSku, filters, sort),
    excludeAccount,
    unexcludeAccount,
  };
}
