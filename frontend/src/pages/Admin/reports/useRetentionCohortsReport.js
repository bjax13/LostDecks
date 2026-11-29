import { httpsCallable } from "firebase/functions";
import { useCallback, useEffect, useState } from "react";
import * as firebaseClient from "../../../lib/firebase";

/**
 * @typedef {import("./RetentionCohortsReport.jsx").RetentionCohortsPayload} RetentionCohortsPayload
 */

export function useRetentionCohortsReport(enabled) {
  const [payload, setPayload] = useState(null);
  const [loading, setLoading] = useState(Boolean(enabled));
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const loadReport = useCallback(async ({ initial = false } = {}) => {
    if (!firebaseClient.functions) {
      setPayload(null);
      setError(new Error("Firebase is not configured."));
      setLoading(false);
      setRefreshing(false);
      return;
    }

    if (initial) {
      setLoading(true);
    } else {
      setRefreshing(true);
    }
    setError(null);

    try {
      const callable = httpsCallable(firebaseClient.functions, "getAdminRetentionCohorts");
      const result = await callable();
      const data = result?.data;
      setPayload(data && typeof data === "object" ? data : { cohorts: [], meta: {} });
    } catch (err) {
      console.error("Failed to load retention cohorts report", err);
      setError(err instanceof Error ? err : new Error("Failed to load retention cohorts."));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const refresh = useCallback(() => loadReport({ initial: false }), [loadReport]);

  useEffect(() => {
    if (!enabled) {
      setPayload(null);
      setLoading(false);
      setRefreshing(false);
      setError(null);
      return undefined;
    }

    if (!firebaseClient.functions) {
      setPayload(null);
      setLoading(false);
      setError(new Error("Firebase is not configured."));
      return undefined;
    }

    loadReport({ initial: true });
    return undefined;
  }, [enabled, loadReport]);

  return {
    payload,
    loading,
    refreshing,
    error,
    refresh,
  };
}
