import { collectionProgressTargets, datasetMeta, datasetSkus } from "../../../data/collectibles";

/**
 * Catalog sizes for the collection depth report (derived from bundled dataset, not hardcoded).
 */
export function getCatalogDepthTotals() {
  const cardSkus = new Set();
  const pinSkus = new Set();

  for (const sku of datasetSkus) {
    const skuId = sku?.skuId;
    if (typeof skuId !== "string" || !skuId) {
      continue;
    }
    if (skuId.startsWith("PIN-")) {
      pinSkus.add(skuId);
    } else {
      cardSkus.add(skuId);
    }
  }

  const catalogPinTotal = collectionProgressTargets.pins?.totals?.skus ?? pinSkus.size;

  return {
    totalCatalogSkus: cardSkus.size + catalogPinTotal,
    totalCardSkus: cardSkus.size,
    totalPinSkus: catalogPinTotal,
    totalUniqueCards:
      typeof datasetMeta?.totalUniqueCards === "number" ? datasetMeta.totalUniqueCards : 0,
  };
}

/** @typedef {{ id: string; label: string; min: number; max: number | null }} DepthHistogramBucketDefinition */

/** @type {readonly DepthHistogramBucketDefinition[]} */
export const DEPTH_HISTOGRAM_BUCKETS = Object.freeze([
  { id: "b0", label: "0", min: 0, max: 0 },
  { id: "b1", label: "1–10", min: 1, max: 10 },
  { id: "b2", label: "11–50", min: 11, max: 50 },
  { id: "b3", label: "51–100", min: 51, max: 100 },
  { id: "b4", label: "101–200", min: 101, max: 200 },
  { id: "b5", label: "201–300", min: 201, max: 300 },
  { id: "b6", label: "301+", min: 301, max: null },
]);

/**
 * @param {number} distinctCatalogSkus
 */
export function histogramBucketForDistinctCount(distinctCatalogSkus) {
  const count = Number.isFinite(distinctCatalogSkus)
    ? Math.max(0, Math.floor(distinctCatalogSkus))
    : 0;
  for (const bucket of DEPTH_HISTOGRAM_BUCKETS) {
    const belowMax = bucket.max === null || count <= bucket.max;
    if (count >= bucket.min && belowMax) {
      return bucket;
    }
  }
  return DEPTH_HISTOGRAM_BUCKETS[DEPTH_HISTOGRAM_BUCKETS.length - 1];
}
