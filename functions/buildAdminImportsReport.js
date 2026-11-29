"use strict";

const { utcDayKey, utcMonthKey } = require("./aiPhotoImportCaps");
/** Max usage docs loaded per refresh (bounds read cost). */
const USAGE_DOC_FETCH_LIMIT = 500;

/**
 * @param {Record<string, unknown> | null | undefined} state
 * @param {number} nowMs
 */
function effectiveUserUsage(state, nowMs) {
  const dayKey = utcDayKey(nowMs);
  const monthKey = utcMonthKey(nowMs);

  let dailyDate = typeof state?.dailyDate === "string" ? state.dailyDate : dayKey;
  let dailyCount = typeof state?.dailyCount === "number" ? state.dailyCount : 0;
  let monthlyMonth = typeof state?.monthlyMonth === "string" ? state.monthlyMonth : monthKey;
  let monthlyCount = typeof state?.monthlyCount === "number" ? state.monthlyCount : 0;

  if (dailyDate !== dayKey) {
    dailyDate = dayKey;
    dailyCount = 0;
  }
  if (monthlyMonth !== monthKey) {
    monthlyMonth = monthKey;
    monthlyCount = 0;
  }

  const lastUsedAtMs =
    state?.lastUsedAt && typeof state.lastUsedAt.toMillis === "function"
      ? state.lastUsedAt.toMillis()
      : typeof state?.lastUsedAt === "number"
        ? state.lastUsedAt
        : null;

  return {
    dailyDate,
    dailyCount,
    monthlyMonth,
    monthlyCount,
    lastUsedAtMs,
  };
}

/**
 * @param {Record<string, unknown> | null | undefined} state
 * @param {number} nowMs
 */
function effectiveGlobalDailyUsage(state, nowMs) {
  const dayKey = utcDayKey(nowMs);
  let dailyDate = typeof state?.dailyDate === "string" ? state.dailyDate : dayKey;
  let dailyCount = typeof state?.dailyCount === "number" ? state.dailyCount : 0;
  if (dailyDate !== dayKey) {
    dailyDate = dayKey;
    dailyCount = 0;
  }
  return { dailyDate, dailyCount };
}

/**
 * @param {{
 *   caps: ReturnType<typeof resolveCapsFromConfig>,
 *   configData: Record<string, unknown> | null,
 *   globalData: Record<string, unknown> | null,
 *   usageDocs: Array<{ id: string, data: Record<string, unknown> | undefined }>,
 *   usageDocCount: number,
 *   usageFetchLimit: number,
 *   nowMs: number,
 * }} input
 */
function buildAdminImportsReport(input) {
  const {
    caps,
    configData,
    globalData,
    usageDocs,
    usageDocCount,
    usageFetchLimit = USAGE_DOC_FETCH_LIMIT,
    nowMs,
  } = input;

  const global = effectiveGlobalDailyUsage(globalData, nowMs);
  const dayKey = utcDayKey(nowMs);
  const monthKey = utcMonthKey(nowMs);

  let usersActiveToday = 0;
  let usersActiveThisMonth = 0;
  let photosThisMonthFromFetchedUsers = 0;

  /** @type {Array<Record<string, unknown>>} */
  const userRows = [];

  for (const doc of usageDocs) {
    const usage = effectiveUserUsage(doc.data, nowMs);
    if (usage.dailyCount > 0) {
      usersActiveToday += 1;
    }
    if (usage.monthlyCount > 0) {
      usersActiveThisMonth += 1;
      photosThisMonthFromFetchedUsers += usage.monthlyCount;
    }

    if (usage.dailyCount > 0 || usage.monthlyCount > 0) {
      userRows.push({
        uid: doc.id,
        dailyCount: usage.dailyCount,
        monthlyCount: usage.monthlyCount,
        dailyCap: caps.perUserDailyCap,
        monthlyCap: caps.perUserMonthlyCap,
        lastUsedAtMs: usage.lastUsedAtMs,
      });
    }
  }

  userRows.sort((a, b) => {
    const monthDelta = (b.monthlyCount ?? 0) - (a.monthlyCount ?? 0);
    if (monthDelta !== 0) {
      return monthDelta;
    }
    const dayDelta = (b.dailyCount ?? 0) - (a.dailyCount ?? 0);
    if (dayDelta !== 0) {
      return dayDelta;
    }
    return String(a.uid).localeCompare(String(b.uid));
  });

  const globalCap = caps.globalDailyCap;
  const globalUtilization =
    globalCap > 0 ? Math.min(100, (global.dailyCount / globalCap) * 100) : null;

  const usageFetchTruncated =
    usageDocs.length >= usageFetchLimit && usageDocCount > usageDocs.length;

  return {
    generatedAtMs: nowMs,
    period: { utcDay: dayKey, utcMonth: monthKey },
    csvBulkImport: {
      trackedInFirestore: false,
      notTrackedYet: ["importCount", "successRate", "itemsAdded"],
      analyticsEvent: "bulk_import_applied",
    },
    aiPhotoImport: {
      configSource: configData ? "firestore" : "defaults",
      caps,
      globalToday: {
        date: global.dailyDate,
        photosUsed: global.dailyCount,
        dailyCap: globalCap,
        utilizationPercent: globalUtilization,
      },
      usageUsers: {
        totalWithUsageDocs: usageDocCount,
        fetched: usageDocs.length,
        fetchLimit: usageFetchLimit,
        truncated: usageFetchTruncated,
        partialSample: usageFetchTruncated,
        activeToday: usageFetchTruncated ? null : usersActiveToday,
        activeThisMonth: usageFetchTruncated ? null : usersActiveThisMonth,
        photosThisMonthSum: usageFetchTruncated ? null : photosThisMonthFromFetchedUsers,
        photosThisMonthSumNote: usageFetchTruncated
          ? "Per-user counts and top users are omitted when usage doc fetch is truncated."
          : null,
      },
      notTrackedYet: [
        "lifetimeAnalyzeCount",
        "successRate",
        "itemsAddedAfterConfirm",
        "estimatedHistoricalSpend",
      ],
      notTrackedYetNote:
        "Per-session success and confirmed item counts are in PostHog only (ai_photo_import_*). Firestore stores rolling daily/monthly photo counts.",
      topUsers: usageFetchTruncated ? [] : userRows.slice(0, 100),
    },
  };
}

module.exports = {
  USAGE_DOC_FETCH_LIMIT,
  buildAdminImportsReport,
  effectiveGlobalDailyUsage,
  effectiveUserUsage,
};
