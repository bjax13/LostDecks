"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  buildAdminTradeMatchPairs,
  canonicalPairLanes,
  countMatchedSkus,
  getAdminTradeMatchesReportHandler,
  parseIsoReportExcludedUids,
} = require("./adminTradeMatchesReport");

test("parseIsoReportExcludedUids supports map and array shapes", () => {
  assert.deepEqual(parseIsoReportExcludedUids({ uidA: true, "": false }), ["uidA"]);
  assert.deepEqual(parseIsoReportExcludedUids(["uidB", "  "]), ["uidB"]);
});

test("canonicalPairLanes keeps left/right piles stable when caller is on the right", () => {
  const lanes = [
    {
      id: "foil",
      youCanSend: [{ skuId: "LEFT-SKU", owned: 1, extras: 1 }],
      theyCanSend: [{ skuId: "RIGHT-SKU", owned: 1, extras: 1 }],
    },
  ];
  const leftPerspective = canonicalPairLanes(lanes, true);
  assert.equal(leftPerspective[0].leftCanSend[0].skuId, "LEFT-SKU");
  assert.equal(leftPerspective[0].rightCanSend[0].skuId, "RIGHT-SKU");

  const rightPerspective = canonicalPairLanes(lanes, false);
  assert.equal(rightPerspective[0].leftCanSend[0].skuId, "RIGHT-SKU");
  assert.equal(rightPerspective[0].rightCanSend[0].skuId, "LEFT-SKU");
});

test("buildAdminTradeMatchPairs dedupes pairs and respects ISO report exclusions", () => {
  const docs = [
    { ownerUid: "collector-a", skuId: "LT24-ELS-01-FOIL", quantity: 1, tradeFlag: "iso" },
    { ownerUid: "collector-a", skuId: "LT24-HLD-01-FOIL", quantity: 2 },
    { ownerUid: "collector-b", skuId: "LT24-ELS-01-FOIL", quantity: 1, tradeFlag: "uft" },
    { ownerUid: "collector-c", skuId: "LT24-ELS-01-FOIL", quantity: 1, tradeFlag: "uft" },
  ];
  const keepByUserId = new Map([
    ["collector-a", { dun: 1, foil: 1, pins: 1 }],
    ["collector-b", { dun: 1, foil: 1, pins: 1 }],
    ["collector-c", { dun: 1, foil: 1, pins: 1 }],
  ]);

  const preferencesByUserId = new Map(
    [...keepByUserId.entries()].map(([uid, matchKeep]) => [uid, { matchKeep }]),
  );

  const { pairs } = buildAdminTradeMatchPairs({
    collectionDocs: docs,
    preferencesByUserId,
    optedOutUserIds: new Set(),
    excludedReportUids: new Set(["collector-c"]),
  });

  assert.equal(pairs.length, 1);
  assert.deepEqual([pairs[0].leftUid, pairs[0].rightUid], ["collector-a", "collector-b"]);
  assert.equal(pairs[0].matchCount, countMatchedSkus(pairs[0].lanes));
  assert.ok(pairs[0].lanes.some((lane) => lane.id === "foil"));
});

test("buildAdminTradeMatchPairs with accountFilter scans only that caller", () => {
  const docs = [
    { ownerUid: "collector-a", skuId: "LT24-ELS-01-FOIL", quantity: 1, tradeFlag: "iso" },
    { ownerUid: "collector-a", skuId: "LT24-HLD-01-FOIL", quantity: 2 },
    { ownerUid: "collector-b", skuId: "LT24-ELS-01-FOIL", quantity: 1, tradeFlag: "uft" },
  ];
  const keepByUserId = new Map([
    ["collector-a", { dun: 1, foil: 1, pins: 1 }],
    ["collector-b", { dun: 1, foil: 1, pins: 1 }],
  ]);
  const preferencesByUserId = new Map(
    [...keepByUserId.entries()].map(([uid, matchKeep]) => [uid, { matchKeep }]),
  );

  const { pairs } = buildAdminTradeMatchPairs({
    collectionDocs: docs,
    preferencesByUserId,
    optedOutUserIds: new Set(),
    excludedReportUids: new Set(),
    accountFilter: "collector-a",
  });

  assert.equal(pairs.length, 1);
  assert.ok(pairs[0].leftUid === "collector-a" || pairs[0].rightUid === "collector-a");
  assert.ok(
    pairs.every((pair) => pair.leftUid === "collector-a" || pair.rightUid === "collector-a"),
  );
});

test("getAdminTradeMatchesReportHandler rejects non-admin callers", async () => {
  await assert.rejects(
    async () =>
      getAdminTradeMatchesReportHandler({
        auth: { uid: "user", token: {} },
        data: {},
      }),
    (err) => err.code === "permission-denied",
  );
});
