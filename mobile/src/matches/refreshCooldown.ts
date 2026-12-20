export const MATCHES_CACHE_TTL_MS = 30_000;

export function getRefreshAvailableInSeconds(cachedAtMs: number | null, nowMs: number) {
  if (typeof cachedAtMs !== "number") return 0;
  return Math.max(0, Math.ceil((MATCHES_CACHE_TTL_MS - (nowMs - cachedAtMs)) / 1000));
}
