import { describe, expect, it, vi } from "vitest";
import {
  aggregateDataQualityReport,
  classifyCollectionEntryQuality,
  DATA_QUALITY_REASON,
  dataQualityReasonLabel,
  filterDataQualityIssues,
} from "./aggregateDataQualityReport.js";

vi.mock("../../../data/collectibles", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    getSkuRecord: (skuId) => {
      const id = String(skuId).toUpperCase();
      if (id === "LT24-ELS-01-DUN" || id === "LT24-ELS-01-FOIL") {
        return {
          skuId: id,
          cardId: "LT24-ELS-01",
          finish: id.endsWith("FOIL") ? "FOIL" : "DUN",
        };
      }
      if (id === "PIN-CF-01") {
        return {
          skuId: id,
          cardId: id,
          finish: null,
          card: { collectibleType: "pin", category: "pin" },
        };
      }
      return null;
    },
    getCollectibleRecord: (cardId) => {
      if (cardId === "LT24-ELS-01") {
        return { id: cardId, category: "story", collectibleType: "card" };
      }
      if (cardId === "PIN-CF-01" || cardId === "PIN-MISSING") {
        return { id: cardId, category: "pin", collectibleType: "pin" };
      }
      return null;
    },
    getFinishesForCard: (cardId) => (cardId === "LT24-ELS-01" ? ["DUN", "FOIL", "GHOST"] : []),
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

  it("reads sku and skuid field aliases", () => {
    expect(classifyCollectionEntryQuality({ sku: "lt24-els-01-dun" })).toBeNull();
    expect(classifyCollectionEntryQuality({ skuid: "  LT24-ELS-01-DUN  " })).toBeNull();
  });

  it("flags a finish on a catalog pin SKU when cardId is omitted", () => {
    expect(
      classifyCollectionEntryQuality({
        skuId: "PIN-CF-01",
        finish: " foil ",
      }),
    ).toEqual({
      reason: DATA_QUALITY_REASON.INVALID_FINISH,
      detail: 'Pin SKU "PIN-CF-01" must not have a finish (got "FOIL").',
    });
  });

  it("flags a catalog SKU whose finish does not match the entry finish", () => {
    expect(
      classifyCollectionEntryQuality({
        skuId: "LT24-ELS-01-DUN",
        finish: "FOIL",
      }),
    ).toMatchObject({
      reason: DATA_QUALITY_REASON.INVALID_FINISH,
    });
  });

  it("accepts a catalog SKU whose finish matches after trim and case fold", () => {
    expect(
      classifyCollectionEntryQuality({
        skuId: "LT24-ELS-01-DUN",
        finish: " dun ",
      }),
    ).toBeNull();
  });

  it("flags an unknown cardId", () => {
    expect(
      classifyCollectionEntryQuality({
        cardId: "MISSING-CARD",
        finish: "DUN",
      }),
    ).toEqual({
      reason: DATA_QUALITY_REASON.UNKNOWN_SKU,
      detail: 'Card id "MISSING-CARD" is not in the catalog.',
    });
  });

  it("flags a pin card that has a finish and no catalog sku", () => {
    expect(
      classifyCollectionEntryQuality({
        cardId: "PIN-CF-01",
        finish: "DUN",
      }),
    ).toMatchObject({
      reason: DATA_QUALITY_REASON.INVALID_FINISH,
    });
  });

  it("flags a pin card that cannot be resolved to a catalog SKU", () => {
    expect(
      classifyCollectionEntryQuality({
        cardId: "PIN-MISSING",
      }),
    ).toMatchObject({
      reason: DATA_QUALITY_REASON.UNRESOLVABLE,
    });
  });

  it("accepts a pin card whose document id resolves to a catalog SKU", () => {
    expect(
      classifyCollectionEntryQuality({
        id: "PIN-CF-01",
        cardId: "PIN-CF-01",
      }),
    ).toBeNull();
  });

  it("flags a story card whose cardId plus finish does not build a catalog SKU", () => {
    expect(
      classifyCollectionEntryQuality({
        cardId: "LT24-ELS-01",
        finish: "GHOST",
      }),
    ).toMatchObject({
      reason: DATA_QUALITY_REASON.INVALID_FINISH,
    });
  });

  it("flags a catalog skuId that does not match cardId plus finish", () => {
    expect(
      classifyCollectionEntryQuality({
        cardId: "LT24-ELS-01",
        finish: "DUN",
        skuId: "LT24-ELS-01-FOIL",
      }),
    ).toMatchObject({
      reason: DATA_QUALITY_REASON.INVALID_FINISH,
    });
  });

  it("flags a story card missing both finish and skuId", () => {
    expect(
      classifyCollectionEntryQuality({
        cardId: "LT24-ELS-01",
      }),
    ).toEqual({
      reason: DATA_QUALITY_REASON.UNRESOLVABLE,
      detail: 'Story or herald card "LT24-ELS-01" is missing finish or skuId.',
    });
  });

  it("flags an entry that cannot resolve any sku", () => {
    expect(classifyCollectionEntryQuality({})).toEqual({
      reason: DATA_QUALITY_REASON.UNRESOLVABLE,
      detail: "Could not resolve skuId from entry fields or document id.",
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

  it("falls back to email, uid, or a dash and sorts by account then entry", () => {
    const collectors = new Map([
      ["user-b", { displayName: "  ", email: "bee@example.com" }],
      ["user-c", { displayName: "", email: "  " }],
    ]);
    const result = aggregateDataQualityReport(null, collectors);
    expect(result.totalMismatchCount).toBe(0);

    const sorted = aggregateDataQualityReport(
      [
        { id: "z", ownerUid: "user-c", skuId: "GHOST" },
        { id: "a", skuId: "GHOST" },
        { id: "b", ownerUid: "user-b", skuId: "GHOST" },
        { id: "c", ownerUid: "user-b", skuId: "GHOST2" },
      ],
      collectors,
    );

    expect(sorted.issues.map((row) => row.accountLabel)).toEqual([
      "—",
      "bee@example.com",
      "bee@example.com",
      "user-c",
    ]);
    expect(
      sorted.issues
        .filter((row) => row.accountLabel === "bee@example.com")
        .map((row) => row.entryId),
    ).toEqual(["b", "c"]);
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

  it("matches search against uid, entry id, detail, and reason label", () => {
    expect(filterDataQualityIssues(issues, { search: "u2" })).toHaveLength(1);
    expect(filterDataQualityIssues(issues, { search: "b" })).toHaveLength(1);
    expect(filterDataQualityIssues(issues, { search: "finish" })).toHaveLength(1);
    expect(filterDataQualityIssues(issues, { search: "unknown catalog" })).toHaveLength(1);
    expect(filterDataQualityIssues(issues)).toHaveLength(2);
  });

  it("returns the raw reason when the label is unknown", () => {
    expect(dataQualityReasonLabel("custom-reason")).toBe("custom-reason");
    expect(dataQualityReasonLabel(DATA_QUALITY_REASON.UNRESOLVABLE)).toBe("Unresolvable entry");
  });
});
