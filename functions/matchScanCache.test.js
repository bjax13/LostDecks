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
