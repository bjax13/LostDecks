"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  buildActivationAccountRows,
  buildEarliestCurrentItemAtMsByOwner,
  getAdminActivationReportHandler,
} = require("./adminActivationReport");

test("buildEarliestCurrentItemAtMsByOwner ignores zero-quantity rows without a trade flag", () => {
  const map = buildEarliestCurrentItemAtMsByOwner([
    { ownerUid: "a", quantity: 0, updatedAt: new Date("2026-01-02T00:00:00.000Z") },
    { ownerUid: "a", quantity: 1, updatedAt: new Date("2026-01-01T00:00:00.000Z") },
    {
      ownerUid: "b",
      quantity: 0,
      tradeFlag: "iso",
      updatedAt: new Date("2026-01-03T00:00:00.000Z"),
    },
  ]);

  assert.equal(map.get("a"), Date.parse("2026-01-01T00:00:00.000Z"));
  assert.equal(map.get("b"), Date.parse("2026-01-03T00:00:00.000Z"));
});

test("buildActivationAccountRows pairs Auth signup with earliest collection timestamp", () => {
  const rows = buildActivationAccountRows(
    [
      { uid: "a", metadata: { creationTime: "Wed, 01 Jan 2025 12:00:00 GMT" } },
      { uid: "b", metadata: { creationTime: "Thu, 02 Jan 2025 12:00:00 GMT" } },
    ],
    [
      { ownerUid: "a", quantity: 1, updatedAt: new Date("2026-01-05T00:00:00.000Z") },
      { ownerUid: "a", quantity: 2, updatedAt: new Date("2026-01-04T00:00:00.000Z") },
    ],
  );

  assert.deepEqual(rows, [
    {
      uid: "a",
      signedUpAtMs: Date.parse("Wed, 01 Jan 2025 12:00:00 GMT"),
      earliestCurrentItemAtMs: Date.parse("2026-01-04T00:00:00.000Z"),
    },
    {
      uid: "b",
      signedUpAtMs: Date.parse("Thu, 02 Jan 2025 12:00:00 GMT"),
      earliestCurrentItemAtMs: null,
    },
  ]);
});

test("getAdminActivationReportHandler rejects non-admin callers before reads", async () => {
  let reads = 0;
  const deps = {
    listAuthUsersWithMetadata: async () => {
      reads += 1;
      return [];
    },
    listCollectionDocsForActivation: async () => {
      reads += 1;
      return [];
    },
  };

  await assert.rejects(
    () => getAdminActivationReportHandler({ auth: null }, deps),
    (err) => err.code === "unauthenticated",
  );
  await assert.rejects(
    () => getAdminActivationReportHandler({ auth: { uid: "user", token: {} } }, deps),
    (err) => err.code === "permission-denied",
  );
  assert.equal(reads, 0);
});

test("getAdminActivationReportHandler returns account rows for an admin", async () => {
  const result = await getAdminActivationReportHandler(
    { auth: { uid: "admin", token: { admin: true } } },
    {
      listAuthUsersWithMetadata: async () => [
        { uid: "a", metadata: { creationTime: "Wed, 01 Jan 2025 12:00:00 GMT" } },
      ],
      listCollectionDocsForActivation: async () => [
        { ownerUid: "a", quantity: 1, updatedAt: new Date("2026-01-06T00:00:00.000Z") },
      ],
    },
  );

  assert.deepEqual(result.accounts, [
    {
      uid: "a",
      signedUpAtMs: Date.parse("Wed, 01 Jan 2025 12:00:00 GMT"),
      earliestCurrentItemAtMs: Date.parse("2026-01-06T00:00:00.000Z"),
    },
  ]);
});
