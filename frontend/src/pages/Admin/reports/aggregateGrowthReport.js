export const GROWTH_WEEK_COUNT = 12;
const MS_PER_DAY = 86_400_000;

/**
 * @param {number} referenceMs
 * @returns {number} UTC Monday 00:00 for the week containing referenceMs
 */
export function startOfUtcWeek(referenceMs) {
  const date = new Date(referenceMs);
  const utcDay = date.getUTCDay();
  const daysFromMonday = utcDay === 0 ? 6 : utcDay - 1;
  date.setUTCDate(date.getUTCDate() - daysFromMonday);
  date.setUTCHours(0, 0, 0, 0);
  return date.getTime();
}

/**
 * @param {number} referenceMs
 * @param {number} [weekCount]
 * @returns {number[]}
 */
export function buildRecentWeekStarts(referenceMs, weekCount = GROWTH_WEEK_COUNT) {
  const thisWeekStart = startOfUtcWeek(referenceMs);
  const starts = [];
  for (let index = weekCount - 1; index >= 0; index -= 1) {
    starts.push(thisWeekStart - index * 7 * MS_PER_DAY);
  }
  return starts;
}

/**
 * @param {number} weekStartMs
 * @returns {string}
 */
export function formatWeekLabel(weekStartMs) {
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(weekStartMs));
}

/**
 * @param {Array<{ createdAtMs?: number | null; lastActiveAtMs?: number | null }>} users
 * @param {{ referenceMs?: number; weekCount?: number }} [options]
 */
export function aggregateGrowthReport(users, options = {}) {
  const referenceMs = Number.isFinite(options.referenceMs) ? options.referenceMs : Date.now();
  const weekCount = Number.isFinite(options.weekCount) ? options.weekCount : GROWTH_WEEK_COUNT;
  const weekStarts = buildRecentWeekStarts(referenceMs, weekCount);
  const weeklySignups = weekStarts.map((weekStartMs, index) => {
    const weekEndMs =
      index < weekStarts.length - 1 ? weekStarts[index + 1] : weekStartMs + 7 * MS_PER_DAY;
    const count = users.filter((user) => {
      const createdAtMs = user.createdAtMs;
      return (
        typeof createdAtMs === "number" &&
        Number.isFinite(createdAtMs) &&
        createdAtMs >= weekStartMs &&
        createdAtMs < weekEndMs
      );
    }).length;
    return { weekStartMs, label: formatWeekLabel(weekStartMs), count };
  });

  const activeCutoff7 = referenceMs - 7 * MS_PER_DAY;
  const activeCutoff30 = referenceMs - 30 * MS_PER_DAY;
  let active7Day = 0;
  let active30Day = 0;
  let accountsWithSignup = 0;

  for (const user of users) {
    if (typeof user.createdAtMs === "number" && Number.isFinite(user.createdAtMs)) {
      accountsWithSignup += 1;
    }
    const lastActiveAtMs = user.lastActiveAtMs;
    if (typeof lastActiveAtMs !== "number" || !Number.isFinite(lastActiveAtMs)) {
      continue;
    }
    if (lastActiveAtMs >= activeCutoff7) {
      active7Day += 1;
    }
    if (lastActiveAtMs >= activeCutoff30) {
      active30Day += 1;
    }
  }

  return {
    weeklySignups,
    active7Day,
    active30Day,
    totalAccounts: users.length,
    accountsWithSignup,
    referenceMs,
  };
}
