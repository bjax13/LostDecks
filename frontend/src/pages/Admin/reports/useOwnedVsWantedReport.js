import { doc, onSnapshot } from "firebase/firestore";
import { useCallback, useEffect, useMemo, useState } from "react";
import { getSkuRecord } from "../../../data/collectibles";
import { db } from "../../../lib/firebase";
import { ADMIN_REPORTS_CONFIG_PATH, parseIsoReportExcludedUids } from "./adminReportsConfig";
import { buildOwnedVsWantedTopLists } from "./aggregateOwnedVsWanted";
import { fetchAllIsoCollectionEntries } from "./fetchIsoCollectionEntries";
import { fetchAllOwnedCollectionEntries } from "./fetchOwnedCollectionEntries";

/**
 * @param {boolean} enabled
 * @param {number} [topN]
 */
export function useOwnedVsWantedReport(enabled, topN) {
  const [ownedEntries, setOwnedEntries] = useState([]);
  const [isoEntries, setIsoEntries] = useState([]);
  const [excludedUids, setExcludedUids] = useState([]);
  const [loading, setLoading] = useState(Boolean(enabled));
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const [configSyncError, setConfigSyncError] = useState(null);
  const [configListenerKey, setConfigListenerKey] = useState(0);

  const loadReportData = useCallback(async ({ initial = false } = {}) => {
    if (!db) {
      setOwnedEntries([]);
      setIsoEntries([]);
      setLoadError(new Error("Firebase is not configured."));
      setLoading(false);
      return;
    }

    if (initial) {
      setLoading(true);
    } else {
      setRefreshing(true);
    }
    setLoadError(null);

    try {
      const [nextOwned, nextIso] = await Promise.all([
        fetchAllOwnedCollectionEntries(),
        fetchAllIsoCollectionEntries(),
      ]);
      setOwnedEntries(nextOwned);
      setIsoEntries(nextIso);
    } catch (err) {
      console.error("Failed to load owned vs wanted report", err);
      setLoadError(err instanceof Error ? err : new Error("Failed to load collection entries."));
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
    return loadReportData({ initial: false });
  }, [loadReportData]);

  useEffect(() => {
    if (!enabled) {
      setOwnedEntries([]);
      setIsoEntries([]);
      setExcludedUids([]);
      setLoading(false);
      setRefreshing(false);
      setLoadError(null);
      setConfigSyncError(null);
      return undefined;
    }

    if (!db) {
      setOwnedEntries([]);
      setIsoEntries([]);
      setExcludedUids([]);
      setLoading(false);
      setLoadError(new Error("Firebase is not configured."));
      return undefined;
    }

    loadReportData({ initial: true });
    return undefined;
  }, [enabled, loadReportData]);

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
        console.error("Failed to load report exclusion settings", err);
        setConfigSyncError(
          err instanceof Error ? err : new Error("Failed to load report exclusion settings."),
        );
      },
    );

    return () => unsubscribe();
  }, [enabled, configListenerKey]);

  const report = useMemo(
    () => buildOwnedVsWantedTopLists(ownedEntries, isoEntries, excludedUids, topN),
    [ownedEntries, isoEntries, excludedUids, topN],
  );

  const overlapSet = useMemo(() => new Set(report.overlapSkuIds), [report.overlapSkuIds]);

  const displayNameForSku = useCallback((skuId) => {
    const skuInfo = getSkuRecord(skuId);
    return skuInfo?.card?.displayName ?? skuId;
  }, []);

  return {
    ...report,
    overlapSet,
    excludedUids,
    loading,
    refreshing,
    loadError,
    configSyncError,
    refresh,
    displayNameForSku,
  };
}
