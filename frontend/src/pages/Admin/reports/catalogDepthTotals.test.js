import { describe, expect, it } from "vitest";
import {
  DEPTH_HISTOGRAM_BUCKETS,
  getCatalogDepthTotals,
  histogramBucketForDistinctCount,
} from "./catalogDepthTotals";

describe("getCatalogDepthTotals", () => {
  it("derives card and pin SKU totals from the bundled catalog", () => {
    const totals = getCatalogDepthTotals();
    expect(totals.totalCardSkus).toBeGreaterThan(0);
    expect(totals.totalPinSkus).toBeGreaterThan(0);
    expect(totals.totalCatalogSkus).toBe(totals.totalCardSkus + totals.totalPinSkus);
    expect(totals.totalUniqueCards).toBeGreaterThan(0);
  });
});

describe("histogramBucketForDistinctCount", () => {
  it("places counts into expected buckets", () => {
    expect(histogramBucketForDistinctCount(0).label).toBe("0");
    expect(histogramBucketForDistinctCount(5).label).toBe("1–10");
    expect(histogramBucketForDistinctCount(75).label).toBe("51–100");
    expect(histogramBucketForDistinctCount(500).label).toBe("301+");
  });

  it("covers every histogram bucket label", () => {
    const labels = DEPTH_HISTOGRAM_BUCKETS.map((bucket) => bucket.label);
    expect(new Set(labels).size).toBe(labels.length);
  });
});
