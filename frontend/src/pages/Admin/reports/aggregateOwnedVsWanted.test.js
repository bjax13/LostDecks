import { describe, expect, it } from "vitest";
import {
  aggregateOwnedSkuCounts,
  buildOwnedVsWantedTopLists,
  topSkuCountRows,
} from "./aggregateOwnedVsWanted";

describe("aggregateOwnedSkuCounts", () => {
  it("counts distinct owners per sku", () => {
    const excluded = new Set();
    const map = aggregateOwnedSkuCounts(
      [
        { ownerUid: "a", skuId: "LT24-ELS-01-DUN" },
        { ownerUid: "b", skuId: "LT24-ELS-01-DUN" },
        { ownerUid: "a", skuId: "LT24-ELS-02-DUN" },
      ],
      excluded,
    );
    expect(map.get("LT24-ELS-01-DUN")?.size).toBe(2);
    expect(map.get("LT24-ELS-02-DUN")?.size).toBe(1);
  });

  it("omits excluded owners", () => {
    const map = aggregateOwnedSkuCounts(
      [
        { ownerUid: "a", skuId: "LT24-ELS-01-DUN" },
        { ownerUid: "b", skuId: "LT24-ELS-01-DUN" },
      ],
      new Set(["b"]),
    );
    expect(map.get("LT24-ELS-01-DUN")?.size).toBe(1);
  });
});

describe("topSkuCountRows", () => {
  it("returns the highest counts first and caps at topN", () => {
    const map = new Map([
      ["a-sku", new Set(["u1", "u2", "u3"])],
      ["b-sku", new Set(["u1"])],
      ["c-sku", new Set(["u1", "u2"])],
    ]);
    const top = topSkuCountRows(map, 2);
    expect(top).toHaveLength(2);
    expect(top[0]).toEqual({ skuId: "a-sku", count: 3 });
    expect(top[1]).toEqual({ skuId: "c-sku", count: 2 });
  });
});

describe("buildOwnedVsWantedTopLists", () => {
  it("highlights overlap in the top lists", () => {
    const owned = [];
    const iso = [];
    for (let index = 0; index < 30; index += 1) {
      owned.push({ ownerUid: `owner-${index}`, skuId: `OWN-${index}` });
    }
    owned.push({ ownerUid: "x", skuId: "SHARED" });
    owned.push({ ownerUid: "y", skuId: "SHARED" });

    for (let index = 0; index < 30; index += 1) {
      iso.push({ ownerUid: `iso-${index}`, skuId: `ISO-${index}` });
    }
    iso.push({ ownerUid: "a", skuId: "SHARED" });
    iso.push({ ownerUid: "b", skuId: "SHARED" });
    iso.push({ ownerUid: "c", skuId: "SHARED" });

    const report = buildOwnedVsWantedTopLists(owned, iso, [], 25);
    expect(report.ownedTop).toHaveLength(25);
    expect(report.isoTop).toHaveLength(25);
    expect(report.overlapSkuIds).toContain("SHARED");
  });
});
