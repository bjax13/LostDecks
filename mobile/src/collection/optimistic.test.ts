import { mergeOverlayIntoOwned, snapshotOwned } from "./optimistic";

describe("optimistic collection overlay", () => {
  it("overrides server quantity until sync", () => {
    const merged = mergeOverlayIntoOwned({ SKU1: 2 }, { SKU1: null }, { SKU1: { quantity: 3 } });
    expect(merged.ownedBySkuId.SKU1).toBe(3);
  });

  it("rolls back snapshot restores prior state", () => {
    const merged = mergeOverlayIntoOwned({ SKU1: 2 }, { SKU1: "iso" }, {});
    const snap = snapshotOwned(merged.ownedBySkuId, "SKU1", merged.tradeFlagBySkuId);
    expect(snap).toEqual({ quantity: 2, tradeFlag: "iso" });
  });
});
