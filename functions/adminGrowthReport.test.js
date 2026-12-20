"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  buildGrowthUserRows,
  buildLastCollectionUpdateByOwner,
  getAdminGrowthReportHandler,
  maxTimestampMs,
  parseAuthTimestamp,
} = require("./adminGrowthReport");

test("parseAuthTimestamp accepts Auth metadata date strings", () => {
  const ms = parseAuthTimestamp("Mon, 01 Jan 2024 12:00:00 GMT");
  assert.equal(typeof ms, "number");
  assert.ok(ms > 0);
  assert.equal(parseAuthTimestamp(""), null);
  assert.equal(parseAuthTimestamp(undefined), null);
});

test("maxTimestampMs picks the latest finite timestamp", () => {
  assert.equal(maxTimestampMs(100, 200), 200);
  assert.equal(maxTimestampMs(null, 50), 50);
  assert.equal(maxTimestampMs(undefined, undefined), null);
});

test("buildLastCollectionUpdateByOwner keeps the newest updatedAt per owner", () => {
  const map = buildLastCollectionUpdateByOwner([
    { ownerUid: "a", updatedAt: { toMillis: () => 1000 } },
    { ownerUid: "a", updatedAt: { toMillis: () => 3000 } },
    { ownerUid: "b", updatedAt: { _seconds: 5 } },
    { ownerUid: " ", updatedAt: { toMillis: () => 9000 } },
  ]);
  assert.equal(map.get("a"), 3000);
  assert.equal(map.get("b"), 5000);
  assert.equal(map.has(" "), false);
});

test("buildGrowthUserRows uses the later of sign-in and collection activity", () => {
  const rows = buildGrowthUserRows(
    [{ uid: "a", createdAtMs: 1, lastSignInAtMs: 100 }],
    new Map([["a", 500]]),
  );
  assert.deepEqual(rows, [{ uid: "a", createdAtMs: 1, lastActiveAtMs: 500 }]);
});

test("getAdminGrowthReportHandler rejects non-admin callers before reading data", async () => {
  let reads = 0;
  const deps = {
    listAuthUsersWithMetadata: async () => {
      reads += 1;
      return [];
    },
    listCollectionUpdateDocs: async () => {
      reads += 1;
      return [];
    },
  };

  await assert.rejects(
    () => getAdminGrowthReportHandler({ auth: null }, deps),
    (err) => err.code === "unauthenticated",
  );
  await assert.rejects(
    () => getAdminGrowthReportHandler({ auth: { uid: "user", token: {} } }, deps),
    (err) => err.code === "permission-denied",
  );
  assert.equal(reads, 0);
});

test("getAdminGrowthReportHandler returns growth rows for an admin", async () => {
  const result = await getAdminGrowthReportHandler(
    { auth: { uid: "admin", token: { admin: true } } },
    {
      listAuthUsersWithMetadata: async () => [
        { uid: "a", createdAtMs: 10, lastSignInAtMs: 100 },
        { uid: "b", createdAtMs: 20, lastSignInAtMs: null },
      ],
      listCollectionUpdateDocs: async () => [{ ownerUid: "b", updatedAt: { toMillis: () => 400 } }],
    },
  );

  assert.equal(typeof result.fetchedAtMs, "number");
  assert.deepEqual(result.users, [
    { uid: "a", createdAtMs: 10, lastActiveAtMs: 100 },
    { uid: "b", createdAtMs: 20, lastActiveAtMs: 400 },
  ]);
});
