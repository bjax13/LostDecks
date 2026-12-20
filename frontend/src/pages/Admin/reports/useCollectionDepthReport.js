import { useCallback, useEffect, useMemo, useState } from "react";
import { db } from "../../../lib/firebase";
import { fetchIsoReportExcludedUids } from "./adminReportsConfig";
import {
  aggregateCollectionDepthReport,
  buildDepthHistogram,
  filterAndSortCollectionDepthRows,
} from "./aggregateCollectionDepth";
import { fetchAllCollectionEntries } from "./fetchAllCollectionEntries";

/**
 * @param {boolean} enabled
 * @param {Array<{ uid: string; displayName?: string; email?: string }>} collectors
 */
export function useCollectionDepthReport(enabled, collectors) {
  const [entries, setEntries] = useState([]);
  const [excludedUids, setExcludedUids] = useState([]);
  const [loading, setLoading] = useState(Boolean(enabled));
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(null);

  const loadReportData = useCallback(
    async ({ initial = false } = {}) => {
      if (!enabled) {
        return;
      }

      if (!db) {
        setEntries([]);
        setExcludedUids([]);
        setLoadError(new Error("Firebase is not configured."));
        setLoading(false);
        setRefreshing(false);
        return;
      }

      if (initial) {
        setLoading(true);
      } else {
        setRefreshing(true);
      }
      setLoadError(null);

      try {
        const [nextEntries, nextExcluded] = await Promise.all([
          fetchAllCollectionEntries(),
          fetchIsoReportExcludedUids(),
        ]);
        setEntries(nextEntries);
        setExcludedUids(nextExcluded);
      } catch (err) {
        console.error("Failed to load collection depth report", err);
        setLoadError(
          err instanceof Error ? err : new Error("Failed to load collection depth data."),
        );
      } finally {
        if (initial) {
          setLoading(false);
        } else {
          setRefreshing(false);
        }
      }
    },
    [enabled],
  );

  const refresh = useCallback(() => loadReportData({ initial: false }), [loadReportData]);

  useEffect(() => {
    if (!enabled) {
      setEntries([]);
      setExcludedUids([]);
      setLoading(false);
      setRefreshing(false);
      setLoadError(null);
      return undefined;
    }

    loadReportData({ initial: true });
    return undefined;
  }, [enabled, loadReportData]);

  const aggregated = useMemo(
    () => aggregateCollectionDepthReport(collectors, entries, excludedUids),
    [collectors, entries, excludedUids],
  );

  const histogram = useMemo(() => buildDepthHistogram(aggregated.rows), [aggregated.rows]);

  const filterAndSortRows = useCallback(
    (filters, sort) => filterAndSortCollectionDepthRows(aggregated.rows, filters, sort),
    [aggregated.rows],
  );

  return {
    rows: aggregated.rows,
    catalog: aggregated.catalog,
    excludedCount: aggregated.excludedCount,
    histogram,
    loading,
    refreshing,
    loadError,
    refresh,
    filterAndSortRows,
  };
}
