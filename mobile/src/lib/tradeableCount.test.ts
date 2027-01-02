import {
  aggregateSkuTradeEntryFromDocs,
  buildExplicitTradeQuantityBySku,
  getTradeableCount,
  isSkuOfferedForTrade,
} from "./tradeableCount";
import fixtures from "./tradeableCount.fixtures.json";

describe("tradeableCount generated copy", () => {
  it.each(
    fixtures.cases
      .filter((testCase) => testCase.entry || testCase.aggregateDocs)
      .map((testCase) => [testCase.id, testCase]),
  )("matches fixtures for %s", (_id, testCase) => {
    const prefs = testCase.prefs ?? fixtures.defaults.prefs;
    const entry = testCase.aggregateDocs
      ? aggregateSkuTradeEntryFromDocs(testCase.aggregateDocs)
      : { ...testCase.entry };
    expect(getTradeableCount(entry, prefs, { keepMode: "matches" })).toBe(
      testCase.expect.matches,
    );
    expect(isSkuOfferedForTrade(entry, prefs, { keepMode: "matches" })).toBe(
      testCase.expect.offered,
    );
  });

  it("buildExplicitTradeQuantityBySku picks lowest doc id", () => {
    const map = buildExplicitTradeQuantityBySku(
      [
        { id: "b", skuId: "LT24-ELS-01-DUN", tradeQuantity: 2 },
        { id: "a", skuId: "LT24-ELS-01-DUN", tradeQuantity: 1 },
      ],
      (entry) => entry.skuId ?? null,
    );
    expect(map.get("LT24-ELS-01-DUN")).toBe(1);
  });
});
