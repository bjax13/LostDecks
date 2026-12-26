import {
  buildAiPhotoDraftRow,
  candidateSkuIdsForRow,
  formatMatchConfidence,
  resolveAnalyzeDraftOutcome,
  summarizeCatalogLabel,
} from "./aiPhotoImportFlow";

describe("aiPhotoImportFlow", () => {
  it("buildAiPhotoDraftRow copies matcher fields", () => {
    const row = buildAiPhotoDraftRow(
      {
        skuId: "LT24-ELS-01-DUN",
        matchConfidence: 0.82,
        candidates: [{ skuId: "LT24-ELS-01-DUN", score: 0.9, reason: "printed-id" }],
        extraction: { name: "Elsecaller", confidence: 0.91 },
      } as never,
      "draft-0",
    );
    expect(row).toMatchObject({
      id: "draft-0",
      skuId: "LT24-ELS-01-DUN",
      extractionLabel: "Elsecaller",
      quantity: 1,
      candidates: [{ skuId: "LT24-ELS-01-DUN", score: 0.9, reason: "printed-id" }],
    });
  });

  it("candidateSkuIdsForRow dedupes current sku with candidates", () => {
    const row = buildAiPhotoDraftRow(
      {
        skuId: "PIN-CF-01",
        matchConfidence: 0.5,
        candidates: [
          { skuId: "PIN-CF-01", score: 0.6, reason: "catalog-search" },
          { skuId: "PIN-CF-02", score: 0.4, reason: "catalog-search" },
        ],
        extraction: { name: "Pin" },
      } as never,
      "draft-1",
    );
    expect(candidateSkuIdsForRow(row)).toEqual(["PIN-CF-01", "PIN-CF-02"]);
  });

  it("formatMatchConfidence renders percents", () => {
    expect(formatMatchConfidence(0.876)).toBe("88%");
    expect(formatMatchConfidence(Number.NaN)).toBe("—");
  });

  it("summarizeCatalogLabel includes sku id when known", () => {
    const label = summarizeCatalogLabel("LT24-ELS-01-DUN");
    expect(label).toContain("LT24-ELS-01-DUN");
  });

  it("resolveAnalyzeDraftOutcome matches web empty vs unchanged behavior", () => {
    expect(resolveAnalyzeDraftOutcome([], false)).toEqual({ kind: "empty" });
    expect(resolveAnalyzeDraftOutcome([], true)).toEqual({ kind: "empty-unchanged" });
    expect(resolveAnalyzeDraftOutcome([{ id: "a" } as never], false)).toEqual({
      kind: "review",
      rows: [{ id: "a" }],
    });
  });
});
