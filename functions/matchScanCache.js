"use strict";

/**
 * In-memory cache of the shared `collections` scan used by getTradeMatches.
 * Cloud Functions reuse a warm instance, so paging and nearby callers can skip a
 * full-table read for a short TTL. Opt-out membership, preferences, and Auth
 * profiles stay uncached so a collector who opts out is excluded immediately.
 */
const DEFAULT_MATCH_SCAN_TTL_MS = 15_000;

function uidOrEmpty(value) {
  return typeof value === "string" ? value : "";
}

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

async function loadOptedOutUserIds(db) {
  const optedOutSnapshot = await db
    .collection("userPreferences")
    .where("matchingOptOut", "==", true)
    .get();
  return new Set(optedOutSnapshot.docs.map((snapshot) => uidOrEmpty(snapshot.id)).filter(Boolean));
}

/**
 * Load match-scan inputs. Collection docs may come from the short TTL cache;
 * opted-out uids are always read fresh.
 * @param {{ collection: (name: string) => any }} db
 * @param {{ load: (loader: () => Promise<unknown>) => Promise<unknown> }} [cache]
 */
async function loadMatchScanInputs(db, cache = matchScanCache) {
  const [collectionDocs, optedOutUserIds] = await Promise.all([
    cache.load(async () => {
      const collectionsSnapshot = await db.collection("collections").get();
      return collectionsSnapshot.docs.map((snapshot) => ({
        id: snapshot.id,
        ...snapshot.data(),
      }));
    }),
    loadOptedOutUserIds(db),
  ]);

  return { collectionDocs, optedOutUserIds };
}

module.exports = {
  DEFAULT_MATCH_SCAN_TTL_MS,
  createMatchScanCache,
  loadMatchScanInputs,
  loadOptedOutUserIds,
  matchScanCache,
};
