import { useCallback, useEffect, useMemo, useState } from "react";
import {
  aggregateDataQualityReport,
  DATA_QUALITY_ISSUE_DISPLAY_LIMIT,
  filterDataQualityIssues,
} from "./aggregateDataQualityReport";
import { fetchAllCollectionEntries } from "./fetchAllCollectionEntries";

/**
 * @param {boolean} enabled
 * @param {Array<{ uid: string; displayName?: string; email?: string }>} collectors
 */
export function useDataQualityReport(enabled, collectors) {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(Boolean(enabled));
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(null);

  const loadEntries = useCallback(
    async ({ initial = false } = {}) => {
      if (!enabled) {
        return;
      }
      if (initial) {
        setLoading(true);
      } else {
        setRefreshing(true);
      }
      setLoadError(null);

      try {
        const nextEntries = await fetchAllCollectionEntries();
        setEntries(nextEntries);
      } catch (err) {
        console.error("Failed to load collection entries for data quality report", err);
        setLoadError(err instanceof Error ? err : new Error("Failed to load collection entries."));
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

  useEffect(() => {
    if (!enabled) {
      setEntries([]);
      setLoading(false);
      setRefreshing(false);
      setLoadError(null);
      return undefined;
    }

    loadEntries({ initial: true });
    return undefined;
  }, [enabled, loadEntries]);

  const refresh = useCallback(() => loadEntries({ initial: false }), [loadEntries]);

  const collectorsByUid = useMemo(() => {
    const map = new Map();
    for (const collector of collectors) {
      if (typeof collector?.uid === "string" && collector.uid) {
        map.set(collector.uid, collector);
      }
    }
    return map;
  }, [collectors]);

  const report = useMemo(
    () => aggregateDataQualityReport(entries, collectorsByUid),
    [entries, collectorsByUid],
  );

  const filterIssues = useCallback(
    (filters) => {
      const filtered = filterDataQualityIssues(report.issues, filters);
      return {
        rows: filtered.slice(0, DATA_QUALITY_ISSUE_DISPLAY_LIMIT),
        totalFiltered: filtered.length,
        truncated: filtered.length > DATA_QUALITY_ISSUE_DISPLAY_LIMIT,
      };
    },
    [report.issues],
  );

  return {
    ...report,
    entriesScanned: entries.length,
    loading,
    refreshing,
    loadError,
    refresh,
    filterIssues,
  };
}
