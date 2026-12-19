// @ts-nocheck — parity with web useTradeMatches; AsyncStorage instead of localStorage.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { httpsCallable } from "firebase/functions";
import { useCallback, useEffect, useMemo, useState } from "react";
import { functions } from "../lib/firebase";
import { DEFAULT_MATCH_PAGE_SIZE } from "../matches/constants";

export const MATCHES_CACHE_TTL_MS = 30_000;

function normalizeMatchRows(rawMatches) {
  if (!Array.isArray(rawMatches)) return [];
  return rawMatches
    .map((entry) => ({
      userId: typeof entry?.userId === "string" ? entry.userId : "",
      displayName:
        typeof entry?.displayName === "string" && entry.displayName.trim()
          ? entry.displayName.trim()
          : "Unknown collector",
      contact: entry?.contact ?? {},
      location: entry?.location ?? {},
      lanes: Array.isArray(entry?.lanes) ? entry.lanes : [],
    }))
    .filter((entry) => entry.userId && entry.lanes.length > 0);
}

function getMatchesCacheKey(
  userId,
  { pageSize = DEFAULT_MATCH_PAGE_SIZE, cursor = null, locationFilter = "off" } = {},
) {
  const normalizedCursor = typeof cursor === "string" && cursor.trim() ? cursor.trim() : "start";
  return `shardstash:matches:${userId}:p${pageSize}:${normalizedCursor}:${locationFilter}`;
}

async function readMatchesCache(userId, options = {}) {
  try {
    const raw = await AsyncStorage.getItem(getMatchesCacheKey(userId, options));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.cachedAtMs) return null;
    return {
      ...parsed,
      matches: normalizeMatchRows(parsed.matches),
    };
  } catch {
    return null;
  }
}

async function writeMatchesCache(userId, payload, options = {}) {
  try {
    await AsyncStorage.setItem(
      getMatchesCacheKey(userId, options),
      JSON.stringify({ ...payload, matches: payload.matches }),
    );
  } catch {
    // ignore
  }
}

export function getRefreshAvailableInSeconds(cachedAtMs, nowMs) {
  if (typeof cachedAtMs !== "number") return 0;
  return Math.max(0, Math.ceil((MATCHES_CACHE_TTL_MS - (nowMs - cachedAtMs)) / 1000));
}

export function useTradeMatches(userId, { locationFilter = "off", ready = true } = {}) {
  const enabled = Boolean(userId && functions);
  const pageSize = DEFAULT_MATCH_PAGE_SIZE;
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState(null);
  const [callerOptedOut, setCallerOptedOut] = useState(false);
  const [matches, setMatches] = useState([]);
  const [cachedAtMs, setCachedAtMs] = useState(null);
  const [refreshToken, setRefreshToken] = useState(0);
  const [skipCache, setSkipCache] = useState(false);
  const [cursor, setCursor] = useState(null);
  const [cursorStack, setCursorStack] = useState([]);
  const [nextCursor, setNextCursor] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [totalOnPage, setTotalOnPage] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const fetchMatches = useMemo(() => {
    if (!functions) return null;
    return httpsCallable(functions, "getTradeMatches");
  }, []);

  const refreshAvailableInSeconds = useMemo(
    () => getRefreshAvailableInSeconds(cachedAtMs, nowMs),
    [cachedAtMs, nowMs],
  );
  const pageIndex = cursorStack.length + 1;
  const canGoPrevious = cursorStack.length > 0;
  const canGoNext = hasMore && Boolean(nextCursor);

  const reload = useCallback(() => {
    if (getRefreshAvailableInSeconds(cachedAtMs, Date.now()) > 0) return;
    setSkipCache(true);
    setRefreshToken((v) => v + 1);
  }, [cachedAtMs]);

  const goToNextPage = useCallback(() => {
    if (!hasMore || !nextCursor) return;
    setCursorStack((stack) => [...stack, cursor]);
    setCursor(nextCursor);
  }, [cursor, hasMore, nextCursor]);

  const goToPreviousPage = useCallback(() => {
    if (cursorStack.length === 0) return;
    const previousCursor = cursorStack[cursorStack.length - 1];
    setCursorStack((stack) => stack.slice(0, -1));
    setCursor(previousCursor);
  }, [cursorStack]);

  useEffect(() => {
    if (!enabled || cachedAtMs == null) {
      return undefined;
    }
    const intervalId = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(intervalId);
  }, [enabled, cachedAtMs]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: refreshToken and cursor/page/filter intentionally refetch matches
  useEffect(() => {
    if (!enabled || !userId || !ready) {
      setMatches([]);
      setLoading(false);
      return;
    }
    if (!fetchMatches) {
      setError(new Error("Cloud Functions is not configured."));
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    (async () => {
      const now = Date.now();
      const cached = await readMatchesCache(userId, { pageSize, cursor, locationFilter });
      if (!skipCache && cached && now - cached.cachedAtMs < MATCHES_CACHE_TTL_MS) {
        if (cancelled) return;
        setCallerOptedOut(Boolean(cached.callerOptedOut));
        setMatches(cached.matches);
        setCachedAtMs(cached.cachedAtMs);
        setNowMs(now);
        setNextCursor(cached.nextCursor ?? null);
        setHasMore(Boolean(cached.hasMore));
        setTotalOnPage(cached.totalOnPage ?? cached.matches.length);
        setLoading(false);
        setSkipCache(false);
        return;
      }

      setSkipCache(false);

      try {
        const response = await fetchMatches({ pageSize, cursor, locationFilter });
        const data = response?.data ?? {};
        const payload = {
          cachedAtMs: Date.now(),
          callerOptedOut: Boolean(data.callerOptedOut),
          matches: normalizeMatchRows(data.matches),
          pageSize: data.pageSize ?? pageSize,
          nextCursor: data.nextCursor ?? null,
          hasMore: Boolean(data.hasMore),
          totalOnPage: data.totalOnPage ?? normalizeMatchRows(data.matches).length,
        };
        if (cancelled) return;
        setCallerOptedOut(payload.callerOptedOut);
        setMatches(payload.matches);
        setCachedAtMs(payload.cachedAtMs);
        setNowMs(payload.cachedAtMs);
        setNextCursor(payload.nextCursor);
        setHasMore(payload.hasMore);
        setTotalOnPage(payload.totalOnPage);
        setLoading(false);
        await writeMatchesCache(userId, payload, { pageSize, cursor, locationFilter });
      } catch (err) {
        if (cancelled) return;
        const rateLimited =
          err?.code === "functions/resource-exhausted" || err?.code === "resource-exhausted";
        setError(
          new Error(
            rateLimited
              ? "You're refreshing too fast, try again in a few seconds"
              : "Could not load matches right now.",
          ),
        );
        setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    enabled,
    userId,
    ready,
    fetchMatches,
    pageSize,
    cursor,
    locationFilter,
    refreshToken,
    skipCache,
  ]);

  return {
    loading,
    error,
    matches,
    callerOptedOut,
    refreshAvailableInSeconds,
    reload,
    goToNextPage,
    goToPreviousPage,
    canGoNext,
    canGoPrevious,
    pageIndex,
    hasMore,
    totalOnPage,
    locationFilter,
  };
}
