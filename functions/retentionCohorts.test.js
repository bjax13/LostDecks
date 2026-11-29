const test = require("node:test");
const assert = require("node:assert/strict");
const {
  activityWindowForOffset,
  computeRetentionCohorts,
  getAdminRetentionCohortsHandler,
  hadActivityInWindow,
  mergeUsersWithActivity,
  startOfUtcWeekMonday,
} = require("./retentionCohorts");

test("startOfUtcWeekMonday anchors on Monday 00:00 UTC", () => {
  const wednesday = new Date("2024-01-10T15:30:00.000Z");
  const monday = startOfUtcWeekMonday(wednesday);
  assert.equal(monday.toISOString(), "2024-01-08T00:00:00.000Z");
});

test("hadActivityInWindow is inclusive on start and exclusive on end", () => {
  const start = new Date("2024-01-15T00:00:00.000Z");
  const end = new Date("2024-01-22T00:00:00.000Z");
  assert.equal(hadActivityInWindow([start], start, end), true);
  assert.equal(hadActivityInWindow([end], start, end), false);
  assert.equal(hadActivityInWindow([new Date("2024-01-18T12:00:00.000Z")], start, end), true);
});

test("computeRetentionCohorts groups signup weeks and counts week-1 returns from collection activity", () => {
  const cohortWeek = new Date("2024-01-08T00:00:00.000Z");
  const userA = {
    uid: "a",
    signupAt: new Date("2024-01-09T10:00:00.000Z"),
    activityTimestamps: [new Date("2024-01-16T12:00:00.000Z")],
  };
  const userB = {
    uid: "b",
    signupAt: new Date("2024-01-10T10:00:00.000Z"),
    activityTimestamps: [new Date("2024-01-12T12:00:00.000Z")],
  };
  const userC = {
    uid: "c",
    signupAt: new Date("2024-01-11T10:00:00.000Z"),
    activityTimestamps: [],
  };

  const result = computeRetentionCohorts(
    [userA, userB, userC],
    new Date("2024-01-23T00:00:00.000Z"),
  );
  assert.equal(result.cohorts.length, 1);
  const cohort = result.cohorts[0];
  assert.equal(cohort.cohortWeekStart, "2024-01-08");
  assert.equal(cohort.signups, 3);
  assert.equal(cohort.weeks.week1.status, "complete");
  assert.equal(cohort.weeks.week1.returned, 1);
  assert.equal(cohort.weeks.week1.eligible, 3);
  assert.equal(cohort.weeks.week1.percent, 33.3);

  const week1Window = activityWindowForOffset(cohortWeek, 1);
  assert.equal(week1Window.start.toISOString(), "2024-01-15T00:00:00.000Z");
  assert.equal(week1Window.end.toISOString(), "2024-01-22T00:00:00.000Z");
  assert.equal(cohort.weeks.week4.status, "pending");
  assert.equal(cohort.weeks.week4.percent, null);
});

test("getAdminRetentionCohortsHandler rejects non-admin callers", async () => {
  await assert.rejects(
    () => getAdminRetentionCohortsHandler({ auth: null }),
    (err) => err.code === "unauthenticated",
  );
  await assert.rejects(
    () => getAdminRetentionCohortsHandler({ auth: { uid: "u", token: {} } }),
    (err) => err.code === "permission-denied",
  );
});

test("getAdminRetentionCohortsHandler aggregates auth signup and per-owner collection timestamps", async () => {
  const asOf = new Date("2024-02-20T00:00:00.000Z");
  const result = await getAdminRetentionCohortsHandler(
    { auth: { uid: "admin", token: { admin: true } } },
    {
      asOf,
      listAuthUsersWithSignup: async () => [
        { uid: "a", signupAt: new Date("2024-01-09T00:00:00.000Z") },
        { uid: "b", signupAt: new Date("2024-01-09T12:00:00.000Z") },
      ],
      listCollectionActivityByOwner: async () =>
        new Map([
          ["a", [new Date("2024-01-16T00:00:00.000Z")]],
          ["b", []],
        ]),
    },
  );

  assert.equal(result.cohorts[0].signups, 2);
  assert.equal(result.cohorts[0].weeks.week1.returned, 1);
  assert.equal(result.meta.activityBasis, "collection_updated_at");
});

test("mergeUsersWithActivity attaches empty activity arrays", () => {
  const merged = mergeUsersWithActivity(
    [{ uid: "x", signupAt: new Date("2024-01-01T00:00:00.000Z") }],
    new Map(),
  );
  assert.deepEqual(merged[0].activityTimestamps, []);
});
