"use strict";

const { getAuth } = require("firebase-admin/auth");
const { getFirestore } = require("firebase-admin/firestore");
const { assertSiteAdmin } = require("./adminCollections");

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const COLLECTION_ACTIVITY_PAGE_SIZE = 1000;
const MAX_COHORT_ROWS = 104;

const RETENTION_WEEK_OFFSETS = [1, 4, 12];

const NOT_TRACKED_IN_REPORT = [
  {
    id: "site_visits",
    label: "Site visits and page views (PostHog $pageview)",
  },
  {
    id: "activity_history",
    label: "Durable per-user activity history (audit log)",
  },
];

const DATA_LIMITATIONS = [
  {
    id: "latest_updated_at_per_entry",
    label:
      "Each collection row stores only its latest updatedAt. Re-editing the same item replaces the earlier timestamp, so an edit in week 1 overwritten by a week 4 edit on that row no longer counts for week 1. Distinct items keep separate timestamps.",
  },
];

/**
 * @param {Date} date
 * @returns {Date}
 */
function startOfUtcWeekMonday(date) {
  const d = new Date(date.getTime());
  const weekday = d.getUTCDay();
  const daysSinceMonday = (weekday + 6) % 7;
  d.setUTCDate(d.getUTCDate() - daysSinceMonday);
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

/**
 * @param {string | Date | null | undefined} value
 * @returns {Date | null}
 */
function parseTimestamp(value) {
  if (!value) {
    return null;
  }
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  if (typeof value.toDate === "function") {
    const converted = value.toDate();
    return converted instanceof Date && !Number.isNaN(converted.getTime()) ? converted : null;
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * @param {Date} cohortWeekStart
 * @param {number} weekOffset
 */
function activityWindowForOffset(cohortWeekStart, weekOffset) {
  const startMs = cohortWeekStart.getTime() + weekOffset * 7 * MS_PER_DAY;
  return {
    start: new Date(startMs),
    end: new Date(startMs + 7 * MS_PER_DAY),
  };
}

/**
 * @param {readonly Date[]} activityTimestamps
 * @param {Date} windowStart
 * @param {Date} windowEnd
 */
function hadActivityInWindow(activityTimestamps, windowStart, windowEnd) {
  const startMs = windowStart.getTime();
  const endMs = windowEnd.getTime();
  for (const stamp of activityTimestamps) {
    const ms = stamp.getTime();
    if (ms >= startMs && ms < endMs) {
      return true;
    }
  }
  return false;
}

/**
 * @param {number | null} percent
 */
function formatPercent(percent) {
  if (percent == null || !Number.isFinite(percent)) {
    return null;
  }
  return Math.round(percent * 10) / 10;
}

/**
 * @param {Array<{ uid: string; signupAt: Date | null; activityTimestamps: Date[] }>} users
 * @param {Date} [asOf]
 */
function computeRetentionCohorts(users, asOf = new Date()) {
  const cohortMembers = new Map();

  for (const user of users) {
    if (!user?.uid || !user.signupAt) {
      continue;
    }
    const cohortWeekStart = startOfUtcWeekMonday(user.signupAt);
    const key = cohortWeekStart.toISOString().slice(0, 10);
    const bucket = cohortMembers.get(key) ?? {
      cohortWeekStart: key,
      members: [],
    };
    bucket.members.push({
      uid: user.uid,
      signupAt: user.signupAt,
      activityTimestamps: user.activityTimestamps ?? [],
    });
    cohortMembers.set(key, bucket);
  }

  const cohorts = [...cohortMembers.values()]
    .sort((a, b) => b.cohortWeekStart.localeCompare(a.cohortWeekStart))
    .slice(0, MAX_COHORT_ROWS)
    .map((cohort) => {
      const cohortWeekStart = new Date(`${cohort.cohortWeekStart}T00:00:00.000Z`);
      const signups = cohort.members.length;
      const weeks = {};

      for (const offset of RETENTION_WEEK_OFFSETS) {
        const { start, end } = activityWindowForOffset(cohortWeekStart, offset);
        const windowComplete = asOf.getTime() >= end.getTime();
        let returned = 0;
        let eligible = 0;

        if (windowComplete) {
          eligible = signups;
          for (const member of cohort.members) {
            if (hadActivityInWindow(member.activityTimestamps, start, end)) {
              returned += 1;
            }
          }
        }

        const percent =
          windowComplete && eligible > 0 ? formatPercent((returned / eligible) * 100) : null;

        weeks[`week${offset}`] = {
          offset,
          windowStart: start.toISOString(),
          windowEnd: end.toISOString(),
          status: windowComplete ? "complete" : "pending",
          returned,
          eligible,
          percent,
        };
      }

      return {
        cohortWeekStart: cohort.cohortWeekStart,
        signups,
        weeks,
      };
    });

  return {
    cohorts,
    meta: {
      activityBasis: "collection_updated_at",
      cohortWeekTimezone: "UTC (Monday week start)",
      retentionWeekOffsets: RETENTION_WEEK_OFFSETS,
      notTrackedInReport: NOT_TRACKED_IN_REPORT,
      dataLimitations: DATA_LIMITATIONS,
      returnedDefinition:
        "At least one collection entry updatedAt in the window (not browsing, sign-in, or PostHog page views).",
      generatedAt: asOf.toISOString(),
    },
  };
}

async function listAuthUsersWithSignup() {
  const auth = getAuth();
  const users = [];
  let pageToken;
  do {
    const page = await auth.listUsers(1000, pageToken);
    for (const user of page.users) {
      users.push({
        uid: user.uid,
        signupAt: parseTimestamp(user.metadata?.creationTime),
      });
    }
    pageToken = page.pageToken;
  } while (pageToken);
  return users;
}

async function listCollectionActivityByOwner(pageSize = COLLECTION_ACTIVITY_PAGE_SIZE) {
  const db = getFirestore();
  const activityByOwner = new Map();
  let lastDoc;
  while (true) {
    let query = db.collection("collections").select("ownerUid", "updatedAt").limit(pageSize);
    if (lastDoc) {
      query = query.startAfter(lastDoc);
    }
    const snapshot = await query.get();
    if (snapshot.empty) {
      break;
    }
    for (const docSnap of snapshot.docs) {
      const data = docSnap.data();
      const ownerUid = typeof data.ownerUid === "string" ? data.ownerUid.trim() : "";
      const updatedAt = parseTimestamp(data.updatedAt);
      if (!ownerUid || !updatedAt) {
        continue;
      }
      const list = activityByOwner.get(ownerUid) ?? [];
      list.push(updatedAt);
      activityByOwner.set(ownerUid, list);
    }
    lastDoc = snapshot.docs[snapshot.docs.length - 1];
    if (snapshot.size < pageSize) {
      break;
    }
  }
  return activityByOwner;
}

function mergeUsersWithActivity(authUsers, activityByOwner) {
  return authUsers.map((user) => ({
    uid: user.uid,
    signupAt: user.signupAt,
    activityTimestamps: activityByOwner.get(user.uid) ?? [],
  }));
}

async function getAdminRetentionCohortsHandler(request, deps = {}) {
  assertSiteAdmin(request);
  const loadAuthUsers = deps.listAuthUsersWithSignup || listAuthUsersWithSignup;
  const loadActivity = deps.listCollectionActivityByOwner || listCollectionActivityByOwner;
  const [authUsers, activityByOwner] = await Promise.all([loadAuthUsers(), loadActivity()]);
  const merged = mergeUsersWithActivity(authUsers, activityByOwner);
  return computeRetentionCohorts(merged, deps.asOf instanceof Date ? deps.asOf : new Date());
}

module.exports = {
  COLLECTION_ACTIVITY_PAGE_SIZE,
  NOT_TRACKED_IN_REPORT,
  RETENTION_WEEK_OFFSETS,
  activityWindowForOffset,
  computeRetentionCohorts,
  getAdminRetentionCohortsHandler,
  hadActivityInWindow,
  listAuthUsersWithSignup,
  listCollectionActivityByOwner,
  mergeUsersWithActivity,
  parseTimestamp,
  startOfUtcWeekMonday,
};
