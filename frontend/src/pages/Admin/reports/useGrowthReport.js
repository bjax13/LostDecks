import { httpsCallable } from "firebase/functions";
import { useCallback, useEffect, useMemo, useState } from "react";
import { functions } from "../../../lib/firebase";
import { aggregateGrowthReport } from "./aggregateGrowthReport";

/**
 * @param {boolean} enabled
 */
export function useGrowthReport(enabled) {
  const [rawUsers, setRawUsers] = useState([]);
  const [fetchedAtMs, setFetchedAtMs] = useState(null);
  const [loading, setLoading] = useState(Boolean(enabled));
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const load = useCallback(async ({ initial = false } = {}) => {
    if (!functions) {
      setRawUsers([]);
      setFetchedAtMs(null);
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
      const callable = httpsCallable(functions, "getAdminGrowthReport");
      const result = await callable();
      const data = /** @type {{ users?: unknown, fetchedAtMs?: unknown }} */ (result?.data ?? {});
      const users = Array.isArray(data.users) ? data.users : [];
      setRawUsers(users);
      setFetchedAtMs(typeof data.fetchedAtMs === "number" ? data.fetchedAtMs : Date.now());
    } catch (err) {
      console.error("Failed to load growth report", err);
      setError(err instanceof Error ? err : new Error("Failed to load growth report."));
    } finally {
      if (initial) {
        setLoading(false);
      } else {
        setRefreshing(false);
      }
    }
  }, []);

  const refresh = useCallback(() => load({ initial: false }), [load]);

  useEffect(() => {
    if (!enabled) {
      setRawUsers([]);
      setFetchedAtMs(null);
      setLoading(false);
      setRefreshing(false);
      setError(null);
      return undefined;
    }

    if (!functions) {
      setRawUsers([]);
      setFetchedAtMs(null);
      setLoading(false);
      setError(new Error("Firebase is not configured."));
      return undefined;
    }

    let cancelled = false;
    (async () => {
      await load({ initial: true });
      if (cancelled) {
        return;
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [enabled, load]);

  const report = useMemo(
    () =>
      aggregateGrowthReport(rawUsers, {
        referenceMs: fetchedAtMs ?? undefined,
      }),
    [rawUsers, fetchedAtMs],
  );

  return {
    report,
    loading,
    refreshing,
    error,
    refresh,
  };
}
