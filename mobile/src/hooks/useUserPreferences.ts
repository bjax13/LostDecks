// @ts-nocheck
import { useEffect, useState } from "react";
import {
  DEFAULT_USER_PREFERENCES,
  subscribeUserPreferences,
  updateUserPreferences,
} from "../lib/userPreferences";

export function useUserPreferences(userId: string | null | undefined) {
  const [preferences, setPreferences] = useState({
    ...DEFAULT_USER_PREFERENCES,
    matchLanes: { ...DEFAULT_USER_PREFERENCES.matchLanes },
    matchKeep: { ...DEFAULT_USER_PREFERENCES.matchKeep },
  });
  const [loading, setLoading] = useState(Boolean(userId));
  const [error, setError] = useState<Error | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!userId) {
      setLoading(false);
      return undefined;
    }
    setLoading(true);
    const unsub = subscribeUserPreferences(
      userId,
      (next) => {
        setPreferences(next);
        setLoading(false);
        setError(null);
      },
      (err) => {
        setError(err as Error);
        setLoading(false);
      },
    );
    return unsub;
  }, [userId]);

  const save = async (updates: Record<string, unknown>) => {
    if (!userId) return;
    setSaving(true);
    setError(null);
    try {
      await updateUserPreferences(userId, updates);
    } catch (err) {
      setError(err as Error);
      throw err;
    } finally {
      setSaving(false);
    }
  };

  return { preferences, loading, error, saving, save };
}
