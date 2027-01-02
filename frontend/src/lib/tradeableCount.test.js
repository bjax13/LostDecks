import { describe, expect, it } from "vitest";
import fixtures from "../../../scripts/fixtures/tradeable-count.json";
import {
  aggregateSkuTradeEntryFromDocs,
  buildExplicitTradeQuantityBySku,
  clampTradeQuantityForWrite,
  collectionDocIncludedInSkuAggregation,
  getTradeableCount,
  hasStoredTradeQuantity,
  isSkuOfferedForTrade,
  laneForSkuId,
  normalizeMatchKeepMatches,
  normalizeMatchKeepRelaxed,
  pickExplicitTradeQuantityFromDocs,
  readEffectiveTradeQuantity,
  resolveExplicitTradeQuantity,
  shouldAttachUftTag,
} from "./tradeableCount.js";

describe("getTradeableCount fixtures", () => {
  for (const testCase of fixtures.cases) {
    if (!testCase.entry) {
      continue;
    }
    it(testCase.id, () => {
      const prefs = testCase.prefs ?? fixtures.defaults.prefs;
      const entry = { ...testCase.entry };
      expect(getTradeableCount(entry, prefs, { keepMode: "matches" })).toBe(
        testCase.expect.matches,
      );
      expect(getTradeableCount(entry, prefs, { keepMode: "relaxed" })).toBe(
        testCase.expect.relaxed,
      );
      expect(isSkuOfferedForTrade(entry, prefs, { keepMode: "matches" })).toBe(
        testCase.expect.offered,
      );
      expect(shouldAttachUftTag(entry, prefs, { keepMode: "matches" })).toBe(
        testCase.expect.uftTag,
      );
    });
  }
});

describe("aggregateSkuTradeEntryFromDocs", () => {
  it("ignores placeholder tradeQuantity keys when picking the lowest doc", () => {
    const entry = aggregateSkuTradeEntryFromDocs([
      { id: "a", skuId: "LT24-ELS-01-DUN", quantity: 2, tradeQuantity: undefined },
      { id: "b", skuId: "LT24-ELS-01-DUN", quantity: 1, tradeQuantity: 1 },
    ]);
    expect(entry.owned).toBe(3);
    expect(entry.tradeQuantity).toBe(1);
    expect(hasStoredTradeQuantity({ tradeQuantity: undefined })).toBe(false);
    expect(hasStoredTradeQuantity({ tradeQuantity: null })).toBe(true);
    expect(readEffectiveTradeQuantity({ tradeQuantity: "2" }, 3)).toBe(0);
  });

  it("sums quantities and picks lowest doc id tradeQuantity", () => {
    const entry = aggregateSkuTradeEntryFromDocs([
      { id: "b", skuId: "LT24-ELS-01-DUN", quantity: 1 },
      { id: "a", skuId: "LT24-ELS-01-DUN", quantity: 2, tradeQuantity: 1 },
      { id: "c", skuId: "LT24-ELS-01-DUN", quantity: 1, tradeQuantity: 3 },
    ]);
    expect(entry.owned).toBe(4);
    expect(entry.tradeQuantity).toBe(1);
  });

  it("returns no tradeQuantity when unset on all docs", () => {
    const entry = aggregateSkuTradeEntryFromDocs([
      { id: "a", skuId: "LT24-ELS-01-DUN", quantity: 2 },
    ]);
    expect(entry.tradeQuantity).toBeUndefined();
  });

  it("keeps explicit zero from a zero-quantity duplicate doc", () => {
    const entry = aggregateSkuTradeEntryFromDocs([
      { id: "a", skuId: "LT24-ELS-01-DUN", quantity: 0, tradeQuantity: 0 },
      { id: "b", skuId: "LT24-ELS-01-DUN", quantity: 4 },
    ]);
    expect(entry.owned).toBe(4);
    expect(entry.tradeQuantity).toBe(0);
  });
});

describe("collectionDocIncludedInSkuAggregation", () => {
  it("includes zero-quantity docs with an explicit tradeQuantity", () => {
    expect(
      collectionDocIncludedInSkuAggregation({
        quantity: 0,
        tradeQuantity: 0,
      }),
    ).toBe(true);
    expect(collectionDocIncludedInSkuAggregation({ quantity: 0 })).toBe(false);
    expect(collectionDocIncludedInSkuAggregation({ quantity: 0, tradeFlag: "iso" })).toBe(true);
  });
});

describe("getTradeableCount edge cases", () => {
  const prefs = fixtures.defaults.prefs;

  it("returns zero for unknown sku lane with malformed explicit quantity", () => {
    expect(
      getTradeableCount({ owned: 2, skuId: "UNKNOWN", tradeQuantity: "x" }, prefs, {
        keepMode: "matches",
      }),
    ).toBe(0);
    expect(isSkuOfferedForTrade({ owned: 2, skuId: "UNKNOWN", tradeQuantity: 0 }, prefs)).toBe(
      false,
    );
  });
});

describe("helpers", () => {
  it("covers lane and keep normalization utilities", () => {
    expect(laneForSkuId("")).toBeNull();
    expect(laneForSkuId("PIN-X-01")).toBe("pins");
    expect(normalizeMatchKeepMatches({ dun: 9 }).dun).toBe(1);
    expect(normalizeMatchKeepRelaxed(null, { dun: 2 }).dun).toBe(2);
    expect(resolveExplicitTradeQuantity(undefined, 1)).toBeUndefined();
    expect(resolveExplicitTradeQuantity(2, 1)).toBe(1);
    expect(readEffectiveTradeQuantity({ quantity: 1 }, 1)).toBeUndefined();
    expect(clampTradeQuantityForWrite(3, 2)).toBe(2);
    expect(clampTradeQuantityForWrite(3, undefined)).toBeUndefined();
  });

  it("aggregates trade flags and explicit overrides", () => {
    const aggregated = aggregateSkuTradeEntryFromDocs([
      { id: "1", skuId: "LT24-ELS-01-DUN", quantity: 1, tradeFlag: "uft" },
      { id: "2", skuId: "LT24-ELS-01-DUN", quantity: 2, tradeFlag: "iso" },
    ]);
    expect(aggregated.owned).toBe(3);
    expect(aggregated.tradeFlag).toBe("iso");
    const explicitMap = buildExplicitTradeQuantityBySku(
      [
        { id: "b", skuId: "lt24-els-01-dun", tradeQuantity: 2 },
        { id: "a", skuId: "LT24-ELS-01-DUN", tradeQuantity: 1 },
      ],
      (entry) => entry.skuId,
    );
    expect(explicitMap.get("LT24-ELS-01-DUN")).toBe(1);
    expect(
      shouldAttachUftTag(
        { owned: 1, tradeFlag: "uft", skuId: "LT24-ELS-01-DUN" },
        fixtures.defaults.prefs,
      ),
    ).toBe(true);
    expect(
      getTradeableCount(
        { owned: 2, tradeFlag: "iso", skuId: "LT24-ELS-01-DUN" },
        fixtures.defaults.prefs,
      ),
    ).toBe(1);
    expect(pickExplicitTradeQuantityFromDocs([])).toBeUndefined();
  });
});

describe("pickExplicitTradeQuantityFromDocs", () => {
  it("chooses lexicographically smallest doc id", () => {
    expect(
      pickExplicitTradeQuantityFromDocs([
        { id: "z", tradeQuantity: 2 },
        { id: "a", tradeQuantity: 1 },
      ]),
    ).toBe(1);
  });
});
