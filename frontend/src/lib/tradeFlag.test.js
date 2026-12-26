import { describe, expect, it } from "vitest";
import {
  buildTradeFlagBySkuId,
  entryMatchesTradeStatus,
  normalizeTradeFlag,
  pileTradeFlagTag,
  tradeFlagLabel,
  tradeStatusEmptyMessage,
  withFlaggedZeroQuantities,
} from "./tradeFlag.js";

describe("pileTradeFlagTag", () => {
  it("uses the pile prefix and joins both flags into one label", () => {
    expect(pileTradeFlagTag("they", ["uft", "iso"])).toBe("They can send you · ISO · UFT");
    expect(pileTradeFlagTag("you", ["iso", "uft"])).toBe("You can send them · ISO · UFT");
  });

  it("keeps a single flag on the pile it belongs to", () => {
    expect(pileTradeFlagTag("they", ["iso"])).toBe("They can send you · ISO");
    expect(pileTradeFlagTag("you", ["uft"])).toBe("You can send them · UFT");
  });

  it("accepts a single flag value and returns empty when nothing matches", () => {
    expect(pileTradeFlagTag("they", "iso")).toBe("They can send you · ISO");
    expect(pileTradeFlagTag("you", [])).toBe("");
  });
});

describe("trade flag helpers", () => {
  it("normalizes flags and labels", () => {
    expect(normalizeTradeFlag("iso")).toBe("iso");
    expect(normalizeTradeFlag("uft")).toBe("uft");
    expect(normalizeTradeFlag("other")).toBeNull();
    expect(tradeFlagLabel("iso")).toBe("ISO");
    expect(tradeFlagLabel("uft")).toBe("UFT");
    expect(tradeFlagLabel("nope")).toBe("");
  });

  it("returns empty-state copy and matches status filters", () => {
    expect(tradeStatusEmptyMessage("iso")).toMatch(/ISO/);
    expect(tradeStatusEmptyMessage("all")).toBeNull();
    expect(entryMatchesTradeStatus("iso", "")).toBe(true);
    expect(entryMatchesTradeStatus("iso", "all")).toBe(true);
    expect(entryMatchesTradeStatus("iso", "iso")).toBe(true);
    expect(entryMatchesTradeStatus("uft", "iso")).toBe(false);
    expect(entryMatchesTradeStatus("uft", "uft")).toBe(true);
    expect(entryMatchesTradeStatus("iso", "flagged")).toBe(true);
    expect(entryMatchesTradeStatus(null, "flagged")).toBe(false);
    expect(entryMatchesTradeStatus("iso", "other")).toBe(true);
  });

  it("builds flag maps and keeps flagged zero quantities", () => {
    expect(buildTradeFlagBySkuId(null)).toEqual({});
    expect(
      buildTradeFlagBySkuId([
        { skuId: "  PIN-CF-01 ", tradeFlag: "iso" },
        { skuId: "", tradeFlag: "uft" },
        { skuId: "PIN-CF-02", tradeFlag: "nope" },
      ]),
    ).toEqual({ "PIN-CF-01": "iso" });

    expect(withFlaggedZeroQuantities(null, null)).toEqual({});
    expect(
      withFlaggedZeroQuantities({ "PIN-CF-01": 2 }, [
        { skuId: "PIN-CF-01", tradeFlag: "iso" },
        { skuId: "PIN-CF-02", tradeFlag: "uft" },
        { skuId: "", tradeFlag: "iso" },
      ]),
    ).toEqual({ "PIN-CF-01": 2, "PIN-CF-02": 0 });
  });
});
