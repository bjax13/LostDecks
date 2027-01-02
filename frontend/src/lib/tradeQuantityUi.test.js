import { describe, expect, it } from "vitest";
import {
  automaticTradeCountForEntry,
  buildTradeQuantityExpectedSnapshot,
  tradeFlagTagLabel,
} from "./tradeQuantityUi.js";

describe("tradeQuantityUi", () => {
  it("labels explicit zero as not for trade in own collection", () => {
    expect(
      tradeFlagTagLabel(
        { skuId: "LT24-ELS-01-DUN", quantity: 2, tradeQuantity: 0 },
        { dun: 1, foil: 1, pins: 1 },
        { inOwnCollection: true },
      ),
    ).toBe("Not for trade");
  });

  it("computes automatic extras from keep count", () => {
    expect(
      automaticTradeCountForEntry(
        { skuId: "LT24-ELS-01-DUN", quantity: 3 },
        { dun: 1, foil: 1, pins: 1 },
      ),
    ).toBe(2);
  });

  it("formats multi-copy offers and ISO", () => {
    const keep = { dun: 1, foil: 1, pins: 1 };
    expect(
      tradeFlagTagLabel({ skuId: "LT24-ELS-01-DUN", quantity: 3, tradeQuantity: 2 }, keep),
    ).toBe("UFT ×2");
    expect(
      tradeFlagTagLabel({ skuId: "LT24-ELS-01-DUN", quantity: 1, tradeFlag: "iso" }, keep),
    ).toBe("ISO");
    expect(
      tradeFlagTagLabel({ skuId: "LT24-ELS-01-DUN", quantity: 1, tradeFlag: "uft" }, keep),
    ).toBe("UFT");
    expect(
      tradeFlagTagLabel({ skuId: "LT24-ELS-01-DUN", quantity: 4, tradeFlag: null }, keep),
    ).toBe("UFT ×3");
    expect(
      tradeFlagTagLabel({ skuId: "LT24-ELS-01-DUN", quantity: 2, tradeQuantity: 0 }, keep, {
        inOwnCollection: false,
      }),
    ).toBe("");
  });

  it("builds expected snapshots for concurrent-edit guards", () => {
    expect(
      buildTradeQuantityExpectedSnapshot({
        skuId: "LT24-ELS-01-DUN",
        quantity: 2,
        tradeFlag: "uft",
        tradeQuantity: 1,
      }),
    ).toEqual({
      quantity: 2,
      tradeFlag: "uft",
      hasExplicitTradeQuantity: true,
      explicitTradeQuantity: 1,
    });
  });
});
