import { describe, expect, it, vi } from "vitest";
import {
  aggregateDataQualityReport,
  classifyCollectionEntryQuality,
  DATA_QUALITY_REASON,
  filterDataQualityIssues,
} from "./aggregateDataQualityReport.js";

vi.mock("../../../data/collectibles", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    getSkuRecord: (skuId) => {
      const id = String(skuId).toUpperCase();
      if (id === "LT24-ELS-01-DUN" || id === "PIN-CF-01") {
        return { skuId: id, cardId: id.startsWith("PIN") ? id : "LT24-ELS-01", finish: "DUN" };
      }
      return null;
    },
    getCollectibleRecord: (cardId) => {
      if (cardId === "LT24-ELS-01") {
        return { id: cardId, category: "story", collectibleType: "card" };
      }
      if (cardId === "PIN-CF-01") {
        return { id: cardId, category: "pin", collectibleType: "pin" };
      }
      return null;
    },
    getFinishesForCard: (cardId) => (cardId === "LT24-ELS-01" ? ["DUN", "FOIL"] : []),
    toSkuId: actual.toSkuId,
  };
});

vi.mock("../../Collection/utils/collectionEntrySku.js", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    resolveCollectionEntrySkuId: (entry) => {
      if (entry?.skuId === "LT24-ELS-01-DUN") {
        return "LT24-ELS-01-DUN";
      }
      if (entry?.id === "PIN-CF-01") {
        return "PIN-CF-01";
      }
      if (entry?.id === "user-a_BAD-SKU") {
        return "BAD-SKU";
      }
      return actual.resolveCollectionEntrySkuId(entry);
    },
  };
});

describe("classifyCollectionEntryQuality", () => {
  it("accepts a valid skuId field", () => {
    expect(
      classifyCollectionEntryQuality({
        id: "user-a_LT24-ELS-01-DUN",
        ownerUid: "user-a",
        skuId: "LT24-ELS-01-DUN",
      }),
    ).toBeNull();
  });

  it("flags finish on a pin even when skuId is catalog-valid", () => {
    expect(
      classifyCollectionEntryQuality({
        id: "user-a_PIN-CF-01",
        ownerUid: "user-a",
        skuId: "PIN-CF-01",
        cardId: "PIN-CF-01",
        finish: "FOIL",
      }),
    ).toMatchObject({
      reason: DATA_QUALITY_REASON.INVALID_FINISH,
    });
  });

  it("flags unknown skuId values", () => {
    expect(
      classifyCollectionEntryQuality({
        id: "user-a_NOTHING",
        ownerUid: "user-a",
        skuId: "NOTHING",
      }),
    ).toEqual({
      reason: DATA_QUALITY_REASON.UNKNOWN_SKU,
      detail: 'SKU "NOTHING" is not in the catalog.',
    });
  });

  it("flags invalid finish on a known card", () => {
    expect(
      classifyCollectionEntryQuality({
        id: "legacy-1",
        ownerUid: "user-a",
        cardId: "LT24-ELS-01",
        finish: "HOLO",
      }),
    ).toMatchObject({
      reason: DATA_QUALITY_REASON.INVALID_FINISH,
    });
  });

  it("flags unresolvable legacy docs", () => {
    expect(
      classifyCollectionEntryQuality({
        id: "user-a_BAD-SKU",
        ownerUid: "user-a",
      }),
    ).toMatchObject({
      reason: DATA_QUALITY_REASON.UNKNOWN_SKU,
    });
  });
});

describe("aggregateDataQualityReport", () => {
  it("counts mismatches and enriches account labels", () => {
    const collectors = new Map([["user-a", { displayName: "Ada", email: "ada@example.com" }]]);
    const result = aggregateDataQualityReport(
      [
        { id: "ok", ownerUid: "user-a", skuId: "LT24-ELS-01-DUN" },
        { id: "bad", ownerUid: "user-a", skuId: "GHOST" },
      ],
      collectors,
    );

    expect(result.totalMismatchCount).toBe(1);
    expect(result.countsByReason[DATA_QUALITY_REASON.UNKNOWN_SKU]).toBe(1);
    expect(result.failedImportsTracked).toBe(false);
    expect(result.issues[0].accountLabel).toBe("Ada");
    expect(result.issues[0].reasonLabel).toBeTruthy();
  });
});

describe("filterDataQualityIssues", () => {
  const issues = [
    {
      entryId: "a",
      ownerUid: "u1",
      accountLabel: "Ada",
      reason: DATA_QUALITY_REASON.UNKNOWN_SKU,
      reasonLabel: "Unknown catalog SKU",
      detail: "SKU",
    },
    {
      entryId: "b",
      ownerUid: "u2",
      accountLabel: "Bee",
      reason: DATA_QUALITY_REASON.INVALID_FINISH,
      reasonLabel: "Invalid finish or foil",
      detail: "finish",
    },
  ];

  it("filters by reason and search text", () => {
    expect(
      filterDataQualityIssues(issues, { reason: DATA_QUALITY_REASON.INVALID_FINISH }),
    ).toHaveLength(1);
    expect(filterDataQualityIssues(issues, { search: "ada" })).toHaveLength(1);
  });
});
