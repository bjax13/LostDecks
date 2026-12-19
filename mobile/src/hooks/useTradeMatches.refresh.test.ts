import {
  getRefreshAvailableInSeconds,
  MATCHES_CACHE_TTL_MS,
} from "../matches/refreshCooldown";

describe("getRefreshAvailableInSeconds", () => {
  it("recomputes remaining cooldown seconds from cache timestamp", () => {
    const cachedAtMs = 10_000;
    expect(getRefreshAvailableInSeconds(cachedAtMs, cachedAtMs)).toBe(30);
    expect(getRefreshAvailableInSeconds(cachedAtMs, cachedAtMs + 15_000)).toBe(15);
    expect(getRefreshAvailableInSeconds(cachedAtMs, cachedAtMs + MATCHES_CACHE_TTL_MS)).toBe(0);
    expect(
      getRefreshAvailableInSeconds(cachedAtMs, cachedAtMs + MATCHES_CACHE_TTL_MS + 5_000),
    ).toBe(0);
  });

  it("returns zero when there is no cache timestamp", () => {
    expect(getRefreshAvailableInSeconds(null, Date.now())).toBe(0);
  });
});
