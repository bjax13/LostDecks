import { describe, expect, it } from "vitest";
import { buildIsoUftSkuLists } from "./isoUftPost.js";

const SAMPLE_ENTRIES = [
  {
    id: "doc-a",
    ownerUid: "collector",
    skuId: "LT24-ELS-01-DUN",
    quantity: 4,
    tradeQuantity: 2,
  },
  {
    id: "doc-b",
    ownerUid: "collector",
    skuId: "LT24-ELS-02-DUN",
    quantity: 3,
  },
];

describe("trade quantity consumers", () => {
  it("buildIsoUftSkuLists exposes explicit counts", () => {
    const { uft } = buildIsoUftSkuLists(SAMPLE_ENTRIES);
    const bySku = new Map(uft.map((row) => [row.skuId, row.quantity]));
    expect(bySku.get("LT24-ELS-01-DUN")).toBe(2);
    expect(bySku.get("LT24-ELS-02-DUN")).toBe(2);
  });

  it("omits SKUs with explicit tradeQuantity zero from UFT lists", () => {
    const { uft } = buildIsoUftSkuLists([
      {
        id: "zero",
        skuId: "LT24-ELS-03-DUN",
        quantity: 3,
        tradeQuantity: 0,
      },
    ]);
    expect(uft).toEqual([]);
  });
});
