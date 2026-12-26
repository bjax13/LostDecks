import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockHttpsCallable = vi.hoisted(() => vi.fn());
const mockFunctions = vi.hoisted(() => ({}));

vi.mock("firebase/functions", () => ({
  httpsCallable: mockHttpsCallable,
}));

vi.mock("../../../lib/firebase", () => ({
  functions: mockFunctions,
}));

import {
  getMatchesCacheKey,
  MATCHES_CACHE_TTL_MS,
  readMatchesCache,
  useTradeMatches,
  writeMatchesCache,
} from "./useTradeMatches.js";

const MATCH_PAYLOAD = {
  callerOptedOut: false,
  matches: [
    {
      userId: "user-2",
      displayName: "Collector Two",
      contact: {
        method: "tradingEmail",
        email: "trade@example.com",
        discordHandle: "",
        discordChannel: "Sanderson Collectors Guild",
        usedFallback: false,
        fallbackReason: null,
      },
      lanes: [
        {
          id: "dun",
          theyCanSend: [{ skuId: "SKU-2", owned: 2, extras: 1 }],
          youCanSend: [{ skuId: "SKU-1", owned: 2, extras: 1 }],
        },
      ],
    },
  ],
  pageSize: 20,
  nextCursor: null,
  hasMore: false,
  totalOnPage: 1,
};

const PAGE_ONE_PAYLOAD = {
  callerOptedOut: false,
  matches: [
    {
      userId: "user-a",
      displayName: "Collector A",
      contact: {
        method: "trueEmail",
        email: "a@example.com",
        usedFallback: false,
        fallbackReason: null,
      },
      lanes: [
        {
          id: "dun",
          theyCanSend: [{ skuId: "SKU-2", owned: 2, extras: 1 }],
          youCanSend: [{ skuId: "SKU-1", owned: 2, extras: 1 }],
        },
      ],
    },
  ],
  pageSize: 1,
  nextCursor: "user-a",
  hasMore: true,
  totalOnPage: 1,
};

const PAGE_TWO_PAYLOAD = {
  callerOptedOut: false,
  matches: [
    {
      userId: "user-b",
      displayName: "Collector B",
      contact: {
        method: "trueEmail",
        email: "b@example.com",
        usedFallback: false,
        fallbackReason: null,
      },
      lanes: [
        {
          id: "dun",
          theyCanSend: [{ skuId: "SKU-3", owned: 2, extras: 1 }],
          youCanSend: [{ skuId: "SKU-1", owned: 2, extras: 1 }],
        },
      ],
    },
  ],
  pageSize: 1,
  nextCursor: null,
  hasMore: false,
  totalOnPage: 1,
};

describe("useTradeMatches cache + cooldown", () => {
  let fetchMock;

  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    fetchMock = vi.fn().mockResolvedValue({ data: MATCH_PAYLOAD });
    mockHttpsCallable.mockReturnValue(fetchMock);
  });

  afterEach(() => {
    window.localStorage.clear();
  });

  it("reads and writes user-keyed localStorage cache", () => {
    writeMatchesCache("uid-1", {
      cachedAtMs: 1_000,
      callerOptedOut: false,
      matches: MATCH_PAYLOAD.matches,
      pageSize: 20,
      nextCursor: null,
      hasMore: false,
      totalOnPage: 1,
    });

    expect(window.localStorage.getItem(getMatchesCacheKey("uid-1"))).toBeTruthy();
    expect(readMatchesCache("uid-1")).toEqual({
      cachedAtMs: 1_000,
      callerOptedOut: false,
      matches: MATCH_PAYLOAD.matches,
      pageSize: 20,
      nextCursor: null,
      hasMore: false,
      totalOnPage: 1,
    });
    expect(readMatchesCache("uid-2")).toBeNull();
  });

  it("fetches from the callable on a cache miss", async () => {
    const { result } = renderHook(() => useTradeMatches("uid-1"));

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith({
      pageSize: 20,
      cursor: null,
      locationFilter: "off",
    });
    expect(result.current.matches).toHaveLength(1);
    expect(result.current.isUsingCachedResult).toBe(false);
    expect(result.current.showRefreshCountdown).toBe(false);
    expect(result.current.refreshAvailableInSeconds).toBeGreaterThan(0);
    expect(result.current.pageIndex).toBe(1);
    expect(result.current.hasMore).toBe(false);
    expect(readMatchesCache("uid-1")?.matches).toHaveLength(1);
  });

  it("uses cached data and skips the callable inside the TTL", async () => {
    const cachedAtMs = Date.now() - 5_000;
    writeMatchesCache("uid-1", {
      cachedAtMs,
      callerOptedOut: false,
      matches: MATCH_PAYLOAD.matches,
      pageSize: 20,
      nextCursor: null,
      hasMore: false,
      totalOnPage: 1,
    });

    const { result } = renderHook(() => useTradeMatches("uid-1"));

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.current.isUsingCachedResult).toBe(true);
    expect(result.current.showRefreshCountdown).toBe(true);
    expect(result.current.cacheAgeSeconds).toBeGreaterThanOrEqual(5);
    expect(result.current.refreshAvailableInSeconds).toBeGreaterThan(0);
    expect(result.current.matches[0].displayName).toBe("Collector Two");
    expect(result.current.matches[0].contact.email).toBe("trade@example.com");
  });

  it("refetches after the TTL expires", async () => {
    writeMatchesCache("uid-1", {
      cachedAtMs: Date.now() - MATCHES_CACHE_TTL_MS - 1_000,
      callerOptedOut: false,
      matches: MATCH_PAYLOAD.matches,
      pageSize: 20,
      nextCursor: null,
      hasMore: false,
      totalOnPage: 1,
    });

    const { result } = renderHook(() => useTradeMatches("uid-1"));

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(result.current.isUsingCachedResult).toBe(false);
    expect(result.current.showRefreshCountdown).toBe(false);
  });

  it("allows a fresh fetch after remount when the cache TTL has expired", async () => {
    writeMatchesCache("uid-1", {
      cachedAtMs: Date.now() - 1_000,
      callerOptedOut: false,
      matches: MATCH_PAYLOAD.matches,
      pageSize: 20,
      nextCursor: null,
      hasMore: false,
      totalOnPage: 1,
    });

    const first = renderHook(() => useTradeMatches("uid-1"));
    await waitFor(() => {
      expect(first.result.current.loading).toBe(false);
    });
    expect(fetchMock).not.toHaveBeenCalled();

    act(() => {
      first.result.current.reload();
    });
    expect(fetchMock).not.toHaveBeenCalled();

    first.unmount();

    writeMatchesCache("uid-1", {
      cachedAtMs: Date.now() - MATCHES_CACHE_TTL_MS - 500,
      callerOptedOut: false,
      matches: MATCH_PAYLOAD.matches,
      pageSize: 20,
      nextCursor: null,
      hasMore: false,
      totalOnPage: 1,
    });

    const second = renderHook(() => useTradeMatches("uid-1"));
    await waitFor(() => {
      expect(second.result.current.loading).toBe(false);
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("reload is a no-op while cooldown remains based on cachedAt state", async () => {
    const { result } = renderHook(() => useTradeMatches("uid-1"));

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const callsBefore = fetchMock.mock.calls.length;
    act(() => {
      result.current.reload();
      result.current.reload();
    });
    expect(fetchMock.mock.calls.length).toBe(callsBefore);
  });

  it("treats malformed cache as a miss", async () => {
    window.localStorage.setItem(getMatchesCacheKey("uid-1"), "{not-json");
    const { result } = renderHook(() => useTradeMatches("uid-1"));

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("does not write cache on fetch errors", async () => {
    fetchMock.mockRejectedValue(new Error("boom"));
    const { result } = renderHook(() => useTradeMatches("uid-1"));

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.error?.message).toBe("Could not load matches right now.");
    expect(readMatchesCache("uid-1")).toBeNull();
  });

  it("surfaces a friendly message for resource-exhausted callable errors", async () => {
    const rateLimitError = new Error("Too many requests");
    rateLimitError.code = "functions/resource-exhausted";
    fetchMock.mockRejectedValue(rateLimitError);

    const { result } = renderHook(() => useTradeMatches("uid-1"));

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.error?.message).toBe(
      "You're refreshing too fast, try again in a few seconds",
    );
    expect(readMatchesCache("uid-1")).toBeNull();
  });

  it("syncs fresh cache updates from other tabs via storage events", async () => {
    const { result } = renderHook(() => useTradeMatches("uid-1"));

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });
    expect(result.current.showRefreshCountdown).toBe(false);

    const cachedAtMs = Date.now() - 3_000;
    const payload = {
      cachedAtMs,
      callerOptedOut: false,
      matches: [
        {
          userId: "user-9",
          displayName: "Other Tab Collector",
          lanes: [
            {
              id: "dun",
              theyCanSend: [{ skuId: "SKU-9", owned: 2, extras: 1 }],
              youCanSend: [{ skuId: "SKU-1", owned: 2, extras: 1 }],
            },
          ],
        },
      ],
      pageSize: 20,
      nextCursor: null,
      hasMore: false,
      totalOnPage: 1,
    };

    act(() => {
      window.localStorage.setItem(getMatchesCacheKey("uid-1"), JSON.stringify(payload));
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: getMatchesCacheKey("uid-1"),
          newValue: JSON.stringify(payload),
        }),
      );
    });

    await waitFor(() => {
      expect(result.current.matches[0]?.displayName).toBe("Other Tab Collector");
    });
    expect(result.current.isUsingCachedResult).toBe(true);
    expect(result.current.showRefreshCountdown).toBe(true);
    expect(result.current.refreshAvailableInSeconds).toBeGreaterThan(0);
  });

  it("pages through callable results with cursor stack navigation", async () => {
    fetchMock
      .mockResolvedValueOnce({ data: PAGE_ONE_PAYLOAD })
      .mockResolvedValueOnce({ data: PAGE_TWO_PAYLOAD })
      .mockResolvedValueOnce({ data: PAGE_ONE_PAYLOAD });

    const { result } = renderHook(() => useTradeMatches("uid-1", { pageSize: 1 }));

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(fetchMock).toHaveBeenCalledWith({
      pageSize: 1,
      cursor: null,
      locationFilter: "off",
    });
    expect(result.current.matches[0].displayName).toBe("Collector A");
    expect(result.current.canGoNext).toBe(true);
    expect(result.current.canGoPrevious).toBe(false);
    expect(result.current.pageIndex).toBe(1);

    act(() => {
      result.current.goToNextPage();
    });

    await waitFor(() => {
      expect(result.current.matches[0]?.displayName).toBe("Collector B");
    });
    expect(fetchMock).toHaveBeenCalledWith({
      pageSize: 1,
      cursor: "user-a",
      locationFilter: "off",
    });
    expect(result.current.pageIndex).toBe(2);
    expect(result.current.canGoPrevious).toBe(true);
    expect(result.current.canGoNext).toBe(false);

    act(() => {
      result.current.goToPreviousPage();
    });

    await waitFor(() => {
      expect(result.current.matches[0]?.displayName).toBe("Collector A");
    });
    expect(result.current.pageIndex).toBe(1);
    expect(result.current.canGoPrevious).toBe(false);
  });

  it("sends the location filter and keeps it out of the cached match rows", async () => {
    const { result } = renderHook(() => useTradeMatches("uid-1", { locationFilter: "state" }));

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(fetchMock).toHaveBeenCalledWith({
      pageSize: 20,
      cursor: null,
      locationFilter: "state",
    });
    expect(result.current.matches[0]).not.toHaveProperty("country");
    expect(result.current.matches[0]).not.toHaveProperty("region");
    expect(getMatchesCacheKey("uid-1", { locationFilter: "state" })).not.toBe(
      getMatchesCacheKey("uid-1", { locationFilter: "off" }),
    );
  });

  it("normalizes discord contacts, invalid lanes, and cache metadata", () => {
    expect(readMatchesCache("")).toBeNull();
    window.localStorage.setItem(
      getMatchesCacheKey("uid-1"),
      JSON.stringify({ cachedAtMs: "nope", matches: [] }),
    );
    expect(readMatchesCache("uid-1")).toBeNull();

    writeMatchesCache("", { cachedAtMs: Date.now(), matches: [] });
    writeMatchesCache("uid-1", {
      cachedAtMs: Date.now(),
      callerOptedOut: false,
      matches: [
        {
          userId: "user-d",
          displayName: "  ",
          contact: {
            method: "discord",
            discordHandle: " ada ",
            discordChannel: "  ",
            usedFallback: true,
            fallbackReason: " missing email ",
          },
          lanes: [
            {
              id: "unknown",
              theyCanSend: [{ skuId: "SKU-2", extras: 1 }],
              youCanSend: [{ skuId: "SKU-1", extras: 1 }],
            },
            {
              id: "pins",
              theyCanSend: [
                { skuId: "", extras: 1 },
                { skuId: "PIN-1", extras: 0 },
                { skuId: "PIN-2", owned: "x", extras: 2, tradeFlags: ["iso", "nope"] },
              ],
              youCanSend: [{ skuId: "PIN-3", extras: 1 }],
            },
          ],
        },
        { userId: "", lanes: [] },
        "bad",
      ],
      pageSize: 20,
      nextCursor: "  cursor  ",
      hasMore: true,
      totalOnPage: "nope",
    });

    const cached = readMatchesCache("uid-1");
    expect(cached.matches).toHaveLength(1);
    expect(cached.matches[0].displayName).toBe("Unknown collector");
    expect(cached.matches[0].contact).toMatchObject({
      method: "discord",
      discordHandle: "ada",
      usedFallback: true,
      fallbackReason: "missing email",
    });
    expect(cached.matches[0].lanes[0].theyCanSend[0].tradeFlags).toEqual(["iso"]);
    expect(cached.pageSize).toBe(20);
    expect(getMatchesCacheKey("uid-1", { pageSize: 99 })).toContain(":p50:");
    expect(cached.nextCursor).toBe("cursor");
    expect(cached.totalOnPage).toBe(1);
  });

  it("strips contact details when a match has no sharing method", () => {
    writeMatchesCache("uid-1", {
      cachedAtMs: Date.now(),
      callerOptedOut: false,
      matches: [
        {
          userId: "user-none",
          displayName: "Private Collector",
          contact: {
            method: "none",
            email: "hidden@example.com",
            discordHandle: "hidden",
            fallbackReason: "This collector has not chosen a contact method.",
          },
          lanes: [
            {
              id: "dun",
              theyCanSend: [{ skuId: "SKU-2", extras: 1 }],
              youCanSend: [{ skuId: "SKU-1", extras: 1 }],
            },
          ],
        },
        {
          userId: "user-missing-contact",
          displayName: "Missing Contact",
          lanes: [
            {
              id: "dun",
              theyCanSend: [{ skuId: "SKU-4", extras: 1 }],
              youCanSend: [{ skuId: "SKU-1", extras: 1 }],
            },
          ],
        },
      ],
      pageSize: 20,
      nextCursor: null,
      hasMore: false,
      totalOnPage: 2,
    });

    const cached = readMatchesCache("uid-1");
    expect(cached.matches[0].contact).toMatchObject({
      method: "none",
      email: "",
      discordHandle: "",
    });
    expect(cached.matches[1].contact).toMatchObject({
      method: "none",
      email: "",
    });
  });

  it("clears state without a user and waits when not ready", async () => {
    const signedOut = renderHook(() => useTradeMatches(null));
    expect(signedOut.result.current.loading).toBe(false);
    expect(signedOut.result.current.matches).toEqual([]);
    signedOut.unmount();

    const waiting = renderHook(() => useTradeMatches("uid-1", { ready: false, pageSize: 0 }));
    expect(waiting.result.current.loading).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
    waiting.unmount();
  });

  it("ignores storage events for other keys, stale caches, and session storage", async () => {
    const { result } = renderHook(() => useTradeMatches("uid-1"));
    await waitFor(() => expect(result.current.loading).toBe(false));

    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: "other", newValue: "{}" }));
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: getMatchesCacheKey("uid-1"),
          storageArea: window.sessionStorage,
        }),
      );
    });

    writeMatchesCache("uid-1", {
      cachedAtMs: Date.now() - MATCHES_CACHE_TTL_MS - 1_000,
      matches: MATCH_PAYLOAD.matches,
    });
    act(() => {
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: getMatchesCacheKey("uid-1"),
          newValue: window.localStorage.getItem(getMatchesCacheKey("uid-1")),
        }),
      );
    });

    act(() => {
      result.current.goToNextPage();
      result.current.goToPreviousPage();
    });
    expect(result.current.pageIndex).toBe(1);
  });
});
