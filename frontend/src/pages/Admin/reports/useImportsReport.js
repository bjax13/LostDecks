import { httpsCallable } from "firebase/functions";
import { useCallback, useEffect, useState } from "react";
import { getFirebaseClient } from "../../../lib/firebase.js";

/**
 * @typedef {import("./importsReportTypes.js").AdminImportsReportPayload} AdminImportsReportPayload
 */

export function useImportsReport(enabled) {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const fetchReport = useCallback(
    async ({ initial = false } = {}) => {
      if (!enabled) {
        return;
      }
      const client = getFirebaseClient();
      if (!client?.functions) {
        setError(new Error("Functions are not configured."));
        return;
      }

      if (initial) {
        setLoading(true);
      } else {
        setRefreshing(true);
      }
      setError(null);

      try {
        const callable = httpsCallable(client.functions, "getAdminImportsReport");
        const result = await callable();
        setReport(result.data ?? null);
      } catch (err) {
        console.error("Failed to load imports report", err);
        setError(err instanceof Error ? err : new Error("Failed to load imports report."));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [enabled],
  );

  useEffect(() => {
    if (!enabled) {
      setReport(null);
      setError(null);
      return;
    }
    fetchReport({ initial: true });
  }, [enabled, fetchReport]);

  const refresh = useCallback(() => fetchReport({ initial: false }), [fetchReport]);

  return { report, loading, refreshing, error, refresh };
}
