"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { createMatchScanCache, DEFAULT_MATCH_SCAN_TTL_MS } = require("./matchScanCache");

test("createMatchScanCache reuses a fresh value and reloads after TTL", async () => {
  let nowMs = 1_000;
  let loads = 0;
  const cache = createMatchScanCache({
    ttlMs: DEFAULT_MATCH_SCAN_TTL_MS,
    now: () => nowMs,
  });

  const loader = async () => {
    loads += 1;
    return { loads };
  };

  assert.deepEqual(await cache.load(loader), { loads: 1 });
  nowMs += DEFAULT_MATCH_SCAN_TTL_MS - 1;
  assert.deepEqual(await cache.load(loader), { loads: 1 });
  nowMs += 1;
  assert.deepEqual(await cache.load(loader), { loads: 2 });
  assert.equal(loads, 2);
});

test("createMatchScanCache coalesces concurrent misses", async () => {
  let loads = 0;
  const cache = createMatchScanCache({ ttlMs: 15_000, now: () => 0 });
  const loader = async () => {
    loads += 1;
    await new Promise((resolve) => setTimeout(resolve, 20));
    return loads;
  };

  const [first, second] = await Promise.all([cache.load(loader), cache.load(loader)]);
  assert.equal(first, 1);
  assert.equal(second, 1);
  assert.equal(loads, 1);
});

test("createMatchScanCache does not keep a failed load", async () => {
  const cache = createMatchScanCache({ ttlMs: 15_000, now: () => 0 });
  await assert.rejects(() => cache.load(async () => Promise.reject(new Error("scan failed"))));
  assert.equal(await cache.load(async () => "ok"), "ok");
});

function fakeMatchDb({ collections, optedOutIds }) {
  const counts = { collections: 0, optedOut: 0 };
  return {
    counts,
    setOptedOutIds(nextIds) {
      optedOutIds = nextIds;
    },
    collection(name) {
      if (name === "collections") {
        return {
          async get() {
            counts.collections += 1;
            return {
              docs: collections.map((data, index) => ({
                id: data.id ?? `doc-${index}`,
                data: () => data,
              })),
            };
          },
        };
      }
      return {
        where() {
          return {
            async get() {
              counts.optedOut += 1;
              return {
                docs: optedOutIds.map((id) => ({ id })),
              };
            },
          };
        },
      };
    },
  };
}

test("loadMatchScanInputs rereads opted-out uids while collections stay cached", async () => {
  const { createMatchScanCache, loadMatchScanInputs } = require("./matchScanCache");
  const cache = createMatchScanCache({ ttlMs: 15_000, now: () => 1_000 });
  const db = fakeMatchDb({
    collections: [{ ownerUid: "collector-two" }],
    optedOutIds: [],
  });

  const first = await loadMatchScanInputs(db, cache);
  assert.deepEqual(first.collectionDocs, [{ id: "doc-0", ownerUid: "collector-two" }]);
  assert.equal(first.optedOutUserIds.has("collector-two"), false);
  assert.equal(db.counts.collections, 1);
  assert.equal(db.counts.optedOut, 1);

  db.setOptedOutIds(["collector-two"]);
  const second = await loadMatchScanInputs(db, cache);
  assert.deepEqual(second.collectionDocs, [{ id: "doc-0", ownerUid: "collector-two" }]);
  assert.equal(second.optedOutUserIds.has("collector-two"), true);
  assert.equal(db.counts.collections, 1);
  assert.equal(db.counts.optedOut, 2);
});
