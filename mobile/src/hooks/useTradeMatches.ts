import AsyncStorage from "@react-native-async-storage/async-storage";
import { httpsCallable } from "firebase/functions";
import { useCallback, useEffect, useMemo, useState } from "react";
import { functions } from "../lib/firebase";

export const MATCHES_CACHE_TTL_MS = 30_000;
export const DEFAULT_MATCH_PAGE_SIZE = 10;

export type MatchPileItem = {
  skuId: string;
  owned: number;
  extras: number;
  tradeFlags?: ("iso" | "uft")[];
};

export type MatchLane = {
  id: string;
  theyCanSend: MatchPileItem[];
  youCanSend: MatchPileItem[];
};

export type TradeMatchRow = {
  userId: string;
  displayName: string;
  lanes: MatchLane[];
};

type FetchState = {
  loading: boolean;
  error: Error | null;
  matches: TradeMatchRow[];
  callerOptedOut: boolean;
  refreshAvailableInSeconds: number;
};

function normalizeMatchRows(raw: unknown): TradeMatchRow[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((entry) => ({
      userId: typeof entry?.userId === "string" ? entry.userId : "",
      displayName:
        typeof entry?.displayName === "string" && entry.displayName.trim()
          ? entry.displayName.trim()
          : "Unknown collector",
      lanes: Array.isArray(entry?.lanes) ? entry.lanes : [],
    }))
    .filter((entry) => entry.userId && entry.lanes.length > 0);
}

function cacheKey(userId: string) {
  return `shardstash:matches:${userId}`;
}

export function useTradeMatches(userId: string | null | undefined) {
  const enabled = Boolean(userId && functions);
  const [state, setState] = useState<FetchState>({
    loading: enabled,
    error: null,
    matches: [],
    callerOptedOut: false,
    refreshAvailableInSeconds: 0,
  });
  const [cachedAtMs, setCachedAtMs] = useState<number | null>(null);
  const [refreshToken, setRefreshToken] = useState(0);

  const fetchMatches = useMemo(() => {
    if (!functions) return null;
    return httpsCallable(functions, "getTradeMatches");
  }, []);

  const reload = useCallback(() => {
    if (!userId) return;
    const remaining = cachedAtMs ? MATCHES_CACHE_TTL_MS - (Date.now() - cachedAtMs) : 0;
    if (remaining > 0) return;
    setRefreshToken((v) => v + 1);
  }, [cachedAtMs, userId]);

  useEffect(() => {
    if (!enabled || !userId || !fetchMatches) {
      setState({
        loading: false,
        error: null,
        matches: [],
        callerOptedOut: false,
        refreshAvailableInSeconds: 0,
      });
      return undefined;
    }

    let cancelled = false;

    async function run() {
      if (!userId || !fetchMatches) return;
      setState((prev) => ({ ...prev, loading: true, error: null }));

      try {
        const cacheRaw = await AsyncStorage.getItem(cacheKey(userId));
        if (cacheRaw) {
          const parsed = JSON.parse(cacheRaw) as { cachedAtMs?: number; matches?: unknown; callerOptedOut?: boolean };
          if (parsed.cachedAtMs && Date.now() - parsed.cachedAtMs < MATCHES_CACHE_TTL_MS) {
            if (!cancelled) {
              setCachedAtMs(parsed.cachedAtMs);
              setState({
                loading: false,
                error: null,
                matches: normalizeMatchRows(parsed.matches),
                callerOptedOut: Boolean(parsed.callerOptedOut),
                refreshAvailableInSeconds: Math.ceil(
                  (MATCHES_CACHE_TTL_MS - (Date.now() - parsed.cachedAtMs)) / 1000,
                ),
              });
            }
            return;
          }
        }

        const result = await fetchMatches({
          pageSize: DEFAULT_MATCH_PAGE_SIZE,
          locationFilter: "off",
        });
        const data = result.data as {
          matches?: unknown;
          callerOptedOut?: boolean;
          cachedAtMs?: number;
        };
        const now = data.cachedAtMs ?? Date.now();
        const matches = normalizeMatchRows(data.matches);
        await AsyncStorage.setItem(
          cacheKey(userId),
          JSON.stringify({ cachedAtMs: now, matches, callerOptedOut: Boolean(data.callerOptedOut) }),
        );
        if (!cancelled) {
          setCachedAtMs(now);
          setState({
            loading: false,
            error: null,
            matches,
            callerOptedOut: Boolean(data.callerOptedOut),
            refreshAvailableInSeconds: Math.ceil(MATCHES_CACHE_TTL_MS / 1000),
          });
        }
      } catch (err) {
        if (!cancelled) {
          setState({
            loading: false,
            error: err as Error,
            matches: [],
            callerOptedOut: false,
            refreshAvailableInSeconds: 0,
          });
        }
      }
    }

    void run();
    return () => {
      cancelled = true;
    };
  }, [enabled, userId, fetchMatches, refreshToken]);

  return { ...state, reload };
}