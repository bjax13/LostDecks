/** @typedef {{ uid: string; signedUpAtMs: number | null; earliestCurrentItemAtMs: number | null }} ActivationAccountRow */

/** @typedef {{ weekStartMs: number; label: string; signups: number; withCurrentItem: number; currentItemShare: number | null }} ActivationWeekRow */

/** @typedef {{ id: string; label: string; count: number }} TimeToFirstItemBucket */

const MS_PER_HOUR = 60 * 60 * 1000;
const MS_PER_DAY = 24 * MS_PER_HOUR;

/**
 * @param {number} ms
 * @returns {number}
 */
export function startOfUtcWeekMs(ms) {
  const date = new Date(ms);
  const day = date.getUTCDay();
  const daysFromMonday = (day + 6) % 7;
  const start = Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate() - daysFromMonday,
  );
  return start;
}

/**
 * @param {number} weekStartMs
 * @returns {string}
 */
export function formatSignupWeekLabel(weekStartMs) {
  return new Date(weekStartMs).toLocaleDateString(undefined, {
    timeZone: "UTC",
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

/**
 * @param {ActivationAccountRow} row
 * @returns {boolean}
 */
/** True when the account has at least one qualifying row in the current Firestore snapshot. */
export function accountHasCurrentCollectionItem(row) {
  return row.earliestCurrentItemAtMs != null;
}

/**
 * @param {number | readonly number[]} values
 * @returns {number | null}
 */
export function medianOf(values) {
  const list = Array.isArray(values) ? [...values] : [values];
  const sorted = list.filter((value) => Number.isFinite(value)).sort((a, b) => a - b);
  if (sorted.length === 0) {
    return null;
  }
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) {
    return sorted[mid];
  }
  return (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * @param {readonly ActivationAccountRow[]} accounts
 * @returns {ActivationWeekRow[]}
 */
export function aggregateActivationBySignupWeek(accounts) {
  const buckets = new Map();

  for (const account of accounts) {
    if (account.signedUpAtMs == null) {
      continue;
    }
    const weekStartMs = startOfUtcWeekMs(account.signedUpAtMs);
    const bucket = buckets.get(weekStartMs) ?? { weekStartMs, signups: 0, withCurrentItem: 0 };
    bucket.signups += 1;
    if (accountHasCurrentCollectionItem(account)) {
      bucket.withCurrentItem += 1;
    }
    buckets.set(weekStartMs, bucket);
  }

  return [...buckets.values()]
    .sort((a, b) => b.weekStartMs - a.weekStartMs)
    .map((bucket) => ({
      weekStartMs: bucket.weekStartMs,
      label: formatSignupWeekLabel(bucket.weekStartMs),
      signups: bucket.signups,
      withCurrentItem: bucket.withCurrentItem,
      currentItemShare: bucket.signups > 0 ? bucket.withCurrentItem / bucket.signups : null,
    }));
}

/**
 * @param {number} deltaMs
 * @returns {string}
 */
function bucketIdForDeltaMs(deltaMs) {
  if (deltaMs < MS_PER_HOUR) {
    return "under1h";
  }
  if (deltaMs < MS_PER_DAY) {
    return "under24h";
  }
  if (deltaMs < 7 * MS_PER_DAY) {
    return "under7d";
  }
  if (deltaMs < 30 * MS_PER_DAY) {
    return "under30d";
  }
  return "over30d";
}

const TIME_TO_FIRST_ITEM_BUCKETS = Object.freeze([
  { id: "under1h", label: "Under 1 hour" },
  { id: "under24h", label: "1–24 hours" },
  { id: "under7d", label: "1–7 days" },
  { id: "under30d", label: "7–30 days" },
  { id: "over30d", label: "Over 30 days" },
]);

/**
 * @param {readonly ActivationAccountRow[]} accounts
 * @returns {{ medianMs: number | null; buckets: TimeToFirstItemBucket[]; sampleSize: number }}
 */
export function buildTimeToFirstItemStats(accounts) {
  const deltas = [];
  for (const account of accounts) {
    if (account.signedUpAtMs == null || account.earliestCurrentItemAtMs == null) {
      continue;
    }
    const delta = account.earliestCurrentItemAtMs - account.signedUpAtMs;
    if (delta < 0) {
      continue;
    }
    deltas.push(delta);
  }

  const counts = new Map(TIME_TO_FIRST_ITEM_BUCKETS.map((bucket) => [bucket.id, 0]));
  for (const delta of deltas) {
    const id = bucketIdForDeltaMs(delta);
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }

  return {
    medianMs: medianOf(deltas),
    sampleSize: deltas.length,
    buckets: TIME_TO_FIRST_ITEM_BUCKETS.map((bucket) => ({
      id: bucket.id,
      label: bucket.label,
      count: counts.get(bucket.id) ?? 0,
    })),
  };
}

/**
 * @param {number | null} ms
 * @returns {string}
 */
export function formatDurationMs(ms) {
  if (ms == null || !Number.isFinite(ms)) {
    return "—";
  }
  if (ms < MS_PER_HOUR) {
    const minutes = Math.round(ms / (60 * 1000));
    return `${minutes} min`;
  }
  if (ms < MS_PER_DAY) {
    const hours = Math.round(ms / MS_PER_HOUR);
    return `${hours} hr`;
  }
  const days = Math.round(ms / MS_PER_DAY);
  return `${days} day${days === 1 ? "" : "s"}`;
}

/**
 * @param {number | null} rate
 * @returns {string}
 */
export function formatActivationRate(rate) {
  if (rate == null || !Number.isFinite(rate)) {
    return "—";
  }
  return `${Math.round(rate * 1000) / 10}%`;
}
