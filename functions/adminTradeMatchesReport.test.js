"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  buildAdminTradeMatchPairs,
  canonicalPairLanes,
  countMatchedSkus,
  finalizeAdminTradeMatchesResponse,
  getAdminTradeMatchesReportHandler,
  parseIsoReportExcludedUids,
} = require("./adminTradeMatchesReport");

const DEFAULT_KEEP = Object.freeze({ dun: 1, foil: 1, pins: 1 });

function preferencesFor(uids) {
  return new Map(uids.map((uid) => [uid, { matchKeep: DEFAULT_KEEP }]));
}

/** One mutual foil-lane pair (2 matched SKUs) between uidA and uidB. */
function appendTwoSkuMutualPair(docs, uidA, uidB, token) {
  const skuOffer = `LT24-${token}-OFFER-FOIL`;
  const skuReturn = `LT24-${token}-RETURN-FOIL`;
  docs.push(
    { ownerUid: uidA, skuId: skuOffer, quantity: 0, tradeFlag: "iso" },
    { ownerUid: uidB, skuId: skuOffer, quantity: 1, tradeFlag: "uft" },
    { ownerUid: uidA, skuId: skuReturn, quantity: 2 },
    { ownerUid: uidB, skuId: skuReturn, quantity: 0, tradeFlag: "iso" },
  );
}

/** Eight reciprocal SKU cycles → 16 distinct matched SKUs between uidA and uidB. */
function appendSixteenSkuMutualPair(docs, uidA, uidB, token) {
  for (let index = 1; index <= 8; index += 1) {
    const pad = String(index).padStart(2, "0");
    const skuAtoB = `LT24-${token}-A${pad}-FOIL`;
    const skuBtoA = `LT24-${token}-B${pad}-FOIL`;
    docs.push(
      { ownerUid: uidA, skuId: skuAtoB, quantity: 2, tradeFlag: "uft" },
      { ownerUid: uidB, skuId: skuAtoB, quantity: 0, tradeFlag: "iso" },
      { ownerUid: uidB, skuId: skuBtoA, quantity: 2, tradeFlag: "uft" },
      { ownerUid: uidA, skuId: skuBtoA, quantity: 0, tradeFlag: "iso" },
    );
  }
}

test("parseIsoReportExcludedUids supports map and array shapes", () => {
  assert.deepEqual(parseIsoReportExcludedUids({ uidA: true, "": false }), ["uidA"]);
  assert.deepEqual(parseIsoReportExcludedUids({ uidA: true, uidB: false }), ["uidA"]);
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

  const pairs = buildAdminTradeMatchPairs({
    collectionDocs: docs,
    preferencesByUserId: preferencesFor(["collector-a", "collector-b", "collector-c"]),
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

  const pairs = buildAdminTradeMatchPairs({
    collectionDocs: docs,
    preferencesByUserId: preferencesFor(["collector-a", "collector-b"]),
    optedOutUserIds: new Set(),
    excludedReportUids: new Set(),
    accountFilter: "collector-a",
  });

  assert.equal(pairs.length, 1);
  assert.ok(
    pairs.some((pair) => pair.rightUid === "collector-b" || pair.leftUid === "collector-b"),
  );
});

test("buildAdminTradeMatchPairs scans all callers before ranking pairs", () => {
  const docs = [];
  appendTwoSkuMutualPair(docs, "aa", "bb", "AABB");
  appendTwoSkuMutualPair(docs, "aa", "cc", "AACC");
  appendSixteenSkuMutualPair(docs, "yy", "zz", "YYZZ");

  const pairs = buildAdminTradeMatchPairs({
    collectionDocs: docs,
    preferencesByUserId: preferencesFor(["aa", "bb", "cc", "yy", "zz"]),
    optedOutUserIds: new Set(),
    excludedReportUids: new Set(),
  });

  const yyZzPair = pairs.find(
    (pair) =>
      (pair.leftUid === "yy" && pair.rightUid === "zz") ||
      (pair.leftUid === "zz" && pair.rightUid === "yy"),
  );
  assert.ok(yyZzPair);
  assert.equal(yyZzPair.matchCount, 16);

  const maxMatchCount = Math.max(...pairs.map((pair) => pair.matchCount));
  assert.equal(pairs[0].matchCount, maxMatchCount);
  assert.equal(maxMatchCount, 16);

  const capped = finalizeAdminTradeMatchesResponse(pairs, 2);
  assert.equal(capped.totalPairCount, pairs.length);
  assert.equal(capped.truncated, pairs.length > 2);
  assert.equal(capped.pairs.length, 2);
  assert.equal(capped.pairs[0].matchCount, 16);
});

test("finalizeAdminTradeMatchesResponse reports honest totals", () => {
  const pairs = [
    { leftUid: "a", rightUid: "b", matchCount: 5, lanes: [] },
    { leftUid: "c", rightUid: "d", matchCount: 3, lanes: [] },
  ];
  const withinCap = finalizeAdminTradeMatchesResponse(pairs, 500);
  assert.equal(withinCap.totalPairCount, 2);
  assert.equal(withinCap.truncated, false);
  assert.equal(withinCap.pairs.length, 2);

  const overCap = finalizeAdminTradeMatchesResponse(pairs, 1);
  assert.equal(overCap.totalPairCount, 2);
  assert.equal(overCap.truncated, true);
  assert.equal(overCap.pairs.length, 1);
});

test("getAdminTradeMatchesReportHandler rejects signed-out and string admin claim", async () => {
  await assert.rejects(
    async () => getAdminTradeMatchesReportHandler({ auth: null, data: {} }),
    (err) => err.code === "unauthenticated",
  );

  await assert.rejects(
    async () =>
      getAdminTradeMatchesReportHandler({
        auth: { uid: "user", token: { admin: "true" } },
        data: {},
      }),
    (err) => err.code === "permission-denied",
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
