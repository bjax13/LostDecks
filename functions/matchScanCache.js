"use strict";

/**
 * In-memory cache of the shared match-scan inputs (`collections` docs + opted-out uids).
 * Cloud Functions reuse a warm instance, so paging and nearby callers can skip a
 * full-table read for a short TTL. Preferences and Auth profiles stay uncached.
 */
const DEFAULT_MATCH_SCAN_TTL_MS = 15_000;

function createMatchScanCache({ ttlMs = DEFAULT_MATCH_SCAN_TTL_MS, now = Date.now } = {}) {
  let entry = null;
  let inFlight = null;

  async function load(loader) {
    const loadedAt = now();
    if (entry && loadedAt - entry.loadedAt < ttlMs) {
      return entry.value;
    }
    if (inFlight) {
      return inFlight;
    }

    inFlight = Promise.resolve()
      .then(() => loader())
      .then((value) => {
        entry = { loadedAt: now(), value };
        inFlight = null;
        return value;
      })
      .catch((err) => {
        inFlight = null;
        throw err;
      });

    return inFlight;
  }

  function clear() {
    entry = null;
    inFlight = null;
  }

  return { load, clear };
}

const matchScanCache = createMatchScanCache();

module.exports = {
  DEFAULT_MATCH_SCAN_TTL_MS,
  createMatchScanCache,
  matchScanCache,
};
