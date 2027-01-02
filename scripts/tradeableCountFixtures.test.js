const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const fixtures = require("./fixtures/tradeable-count.json");
const functionsCopy = require(path.join(__dirname, "..", "functions/tradeableCount.js"));

async function loadFrontendCopy() {
  const mod = await import(
    pathToFileURL(path.join(__dirname, "..", "frontend/src/lib/tradeableCount.js")).href
  );
  return mod;
}

async function loadMcpCopy() {
  const mod = await import(
    pathToFileURL(path.join(__dirname, "..", "mcp-shardstash/src/tradeableCount.js")).href
  );
  return mod;
}

test("tradeable-count fixtures match across copies", async () => {
  const frontend = await loadFrontendCopy();
  const mcp = await loadMcpCopy();

  for (const testCase of fixtures.cases) {
    const prefs = testCase.prefs ?? fixtures.defaults.prefs;
    const entry = { ...testCase.entry };
    for (const [name, mod] of [
      ["frontend", frontend],
      ["functions", functionsCopy],
      ["mcp", mcp],
    ]) {
      assert.equal(
        mod.getTradeableCount(entry, prefs, { keepMode: "matches" }),
        testCase.expect.matches,
        `${testCase.id} matches mode (${name})`,
      );
      assert.equal(
        mod.isSkuOfferedForTrade(entry, prefs, { keepMode: "matches" }),
        testCase.expect.offered,
        `${testCase.id} offered (${name})`,
      );
    }
  }
});
