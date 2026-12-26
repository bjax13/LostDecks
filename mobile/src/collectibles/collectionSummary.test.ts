import {
  buildCollectionSummary,
  buildStashRowsFromEntries,
  decorateCollectionEntries,
} from "./collectionSummary";

describe("collectionSummary", () => {
  it("counts ISO and UFT flags", () => {
    const summary = buildCollectionSummary(
      decorateCollectionEntries([
        { id: "a", skuId: "LT24-ELS-01-DUN", quantity: 1, tradeFlag: "iso" },
        { id: "b", skuId: "LT24-ELS-01-FOIL", quantity: 2, tradeFlag: "uft" },
      ]),
    );
    expect(summary.isoCount).toBe(1);
    expect(summary.uftCount).toBe(1);
    expect(summary.totalQuantity).toBe(3);
  });

  it("buildStashRowsFromEntries sums legacy quantity fields", () => {
    const decorated = decorateCollectionEntries([
      { id: "a", skuId: "LT24-ELS-01-DUN", count: 2, ownerUid: "u" },
      { id: "b", skuId: "LT24-ELS-01-FOIL", copies: 1, ownerUid: "u" },
    ]);
    const rows = buildStashRowsFromEntries(decorated, "all");
    expect(rows).toHaveLength(1);
    expect(rows[0].owned).toBe(3);
  });

  it("builds pin progress breakdown", () => {
    const entries = decorateCollectionEntries([
      { id: "x", skuId: "PIN-CF-01", quantity: 1, ownerUid: "u" },
    ]);
    const summary = buildCollectionSummary(entries);
    expect(summary.progressBreakdowns.pins[0].owned).toBeGreaterThanOrEqual(0);
  });
});
