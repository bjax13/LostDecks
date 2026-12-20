import { httpsCallable } from "firebase/functions";
import { useCallback, useEffect, useMemo, useState } from "react";
import { functions } from "../../../lib/firebase";
import {
  aggregateActivationBySignupWeek,
  buildTimeToFirstItemStats,
} from "./aggregateActivationReport";

/**
 * @param {boolean} enabled
 */
export function useActivationReport(enabled) {
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(Boolean(enabled));
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const loadReport = useCallback(async ({ initial = false } = {}) => {
    if (!functions) {
      setAccounts([]);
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
      const callable = httpsCallable(functions, "getAdminActivationReport");
      const result = await callable();
      const data = /** @type {{ accounts?: unknown }} */ (result?.data ?? {});
      const nextAccounts = Array.isArray(data.accounts) ? data.accounts : [];
      setAccounts(nextAccounts);
    } catch (err) {
      console.error("Failed to load activation report", err);
      setError(err instanceof Error ? err : new Error("Failed to load activation report."));
    } finally {
      if (initial) {
        setLoading(false);
      } else {
        setRefreshing(false);
      }
    }
  }, []);

  const refresh = useCallback(() => loadReport({ initial: false }), [loadReport]);

  useEffect(() => {
    if (!enabled) {
      setAccounts([]);
      setLoading(false);
      setRefreshing(false);
      setError(null);
      return undefined;
    }

    if (!functions) {
      setAccounts([]);
      setLoading(false);
      setError(new Error("Firebase is not configured."));
      return undefined;
    }

    loadReport({ initial: true });
    return undefined;
  }, [enabled, loadReport]);

  const weeklyRows = useMemo(() => aggregateActivationBySignupWeek(accounts), [accounts]);
  const timeToEarliestCurrentItem = useMemo(() => buildTimeToFirstItemStats(accounts), [accounts]);
  const accountsMissingSignup = useMemo(
    () => accounts.filter((row) => row.signedUpAtMs == null).length,
    [accounts],
  );

  return {
    accounts,
    weeklyRows,
    timeToEarliestCurrentItem,
    accountsMissingSignup,
    loading,
    refreshing,
    error,
    refresh,
  };
}
