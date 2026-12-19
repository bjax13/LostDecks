import { ownedQuantityFromEntry, resolveCollectionEntrySkuId } from "./collectionEntrySku";

describe("collectionEntrySku", () => {
  it("resolves skuId field", () => {
    expect(resolveCollectionEntrySkuId({ id: "x", skuId: "lt24-els-01-dun" })).toBe(
      "LT24-ELS-01-DUN",
    );
  });

  it("treats missing quantity as 1 for owned entries", () => {
    expect(ownedQuantityFromEntry({ skuId: "A" })).toBe(1);
    expect(ownedQuantityFromEntry({ skuId: "A", quantity: 0 })).toBe(0);
  });
});
