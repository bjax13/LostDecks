import { buildTradeFlagBySkuId, entryMatchesTradeStatus, normalizeTradeFlag } from "./tradeFlag";

describe("tradeFlag", () => {
  it("normalizes iso and uft", () => {
    expect(normalizeTradeFlag("iso")).toBe("iso");
    expect(normalizeTradeFlag("uft")).toBe("uft");
    expect(normalizeTradeFlag("other")).toBeNull();
  });

  it("filters trade status", () => {
    expect(entryMatchesTradeStatus("iso", "iso")).toBe(true);
    expect(entryMatchesTradeStatus("uft", "iso")).toBe(false);
  });

  it("builds flag map by sku", () => {
    const map = buildTradeFlagBySkuId([
      { skuId: "LT24-ELS-01-DUN", tradeFlag: "iso" },
      { skuId: "LT24-ELS-01-FOIL", tradeFlag: "uft" },
    ]);
    expect(map["LT24-ELS-01-DUN"]).toBe("iso");
    expect(map["LT24-ELS-01-FOIL"]).toBe("uft");
  });
});
