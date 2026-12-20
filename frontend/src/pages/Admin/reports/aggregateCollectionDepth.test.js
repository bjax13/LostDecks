import { describe, expect, it } from "vitest";
import {
  aggregateCollectionDepthReport,
  buildDepthHistogram,
  catalogOwnedPercent,
  filterAndSortCollectionDepthRows,
} from "./aggregateCollectionDepth";
import { getCatalogDepthTotals } from "./catalogDepthTotals";

const COLLECTORS = [
  { uid: "a", displayName: "Ada", email: "ada@example.com" },
  { uid: "b", displayName: "Bee", email: "bee@example.com" },
  { uid: "c", displayName: "Cee", email: "cee@example.com" },
];

describe("aggregateCollectionDepthReport", () => {
  it("aggregates catalog SKUs per collector and respects exclusions", () => {
    const entries = [
      { ownerUid: "a", skuId: "LT24-ELS-01-DUN", quantity: 1 },
      { ownerUid: "a", skuId: "LT24-ELS-01-FOIL", quantity: 1 },
      { ownerUid: "a", skuId: "PIN-CF-01", quantity: 1 },
      { ownerUid: "b", skuId: "LT24-ELS-02-DUN", quantity: 2 },
      { ownerUid: "c", skuId: "LT24-ELS-03-DUN", quantity: 1 },
    ];

    const catalog = getCatalogDepthTotals();
    const { rows } = aggregateCollectionDepthReport(COLLECTORS, entries, ["c"]);

    expect(rows).toHaveLength(2);
    const ada = rows.find((row) => row.uid === "a");
    expect(ada?.distinctCatalogSkus).toBe(3);
    expect(ada?.cardSkusOwned).toBe(2);
    expect(ada?.pinSkusOwned).toBe(1);
    expect(ada?.cardSkusTotal).toBe(catalog.totalCardSkus);
    expect(ada?.pinSkusTotal).toBe(catalog.totalPinSkus);
    expect(ada?.catalogPercent).toBe(catalogOwnedPercent(3, catalog.totalCatalogSkus));
  });

  it("does not count retired pin SKUs toward depth totals", () => {
    const entries = [
      { ownerUid: "a", skuId: "PIN-CPS4-03", quantity: 1 },
      { ownerUid: "a", skuId: "LT24-ELS-01-DUN", quantity: 1 },
    ];
    const { rows } = aggregateCollectionDepthReport(COLLECTORS, entries, []);
    const ada = rows.find((row) => row.uid === "a");
    expect(ada?.distinctCatalogSkus).toBe(1);
    expect(ada?.pinSkusOwned).toBe(0);
    expect(ada?.cardSkusOwned).toBe(1);
  });

  it("keeps zero-item collectors and ignores quantity-zero ISO/UFT wishlist rows", () => {
    const entries = [
      { ownerUid: "b", skuId: "LT24-ELS-02-DUN", quantity: 0, tradeFlag: "iso" },
      { ownerUid: "c", skuId: "LT24-ELS-03-DUN", quantity: 0, tradeFlag: "uft" },
    ];
    const { rows } = aggregateCollectionDepthReport(COLLECTORS, entries, []);
    const ada = rows.find((row) => row.uid === "a");
    const bee = rows.find((row) => row.uid === "b");
    const cee = rows.find((row) => row.uid === "c");
    expect(ada?.distinctCatalogSkus).toBe(0);
    expect(bee?.distinctCatalogSkus).toBe(0);
    expect(bee?.histogramBucket).toBe("0");
    expect(cee?.distinctCatalogSkus).toBe(0);
  });

  it("resolves skuId from legacy document id when fields omit skuId", () => {
    const entries = [
      {
        id: "a_LT24-ELS-01-DUN",
        ownerUid: "a",
        quantity: 1,
      },
    ];
    const { rows } = aggregateCollectionDepthReport(COLLECTORS, entries, []);
    expect(rows.find((row) => row.uid === "a")?.distinctCatalogSkus).toBe(1);
  });

  it("builds histogram counts from rows", () => {
    const entries = [
      { ownerUid: "a", skuId: "LT24-ELS-01-DUN", quantity: 1 },
      { ownerUid: "b", skuId: "LT24-ELS-02-DUN", quantity: 1 },
    ];
    const { rows } = aggregateCollectionDepthReport(COLLECTORS, entries, ["c"]);
    const histogram = buildDepthHistogram(rows);
    const zeros = histogram.find((bucket) => bucket.label === "0");
    const ones = histogram.find((bucket) => bucket.label === "1–10");
    expect(zeros?.count).toBe(0);
    expect(ones?.count).toBe(2);
  });
});

describe("filterAndSortCollectionDepthRows", () => {
  const sampleRows = [
    {
      uid: "a",
      displayName: "Ada",
      email: "ada@example.com",
      distinctCatalogSkus: 3,
      catalogPercent: 1,
      cardSkusOwned: 2,
      cardSkusTotal: 10,
      pinSkusOwned: 1,
      pinSkusTotal: 5,
      histogramBucket: "1–10",
    },
    {
      uid: "b",
      displayName: "Bee",
      email: "bee@example.com",
      distinctCatalogSkus: 10,
      catalogPercent: 5,
      cardSkusOwned: 8,
      cardSkusTotal: 10,
      pinSkusOwned: 2,
      pinSkusTotal: 5,
      histogramBucket: "1–10",
    },
  ];

  it("filters by search and sorts by distinct SKUs descending", () => {
    const filtered = filterAndSortCollectionDepthRows(
      sampleRows,
      { search: "bee" },
      { key: "distinct", direction: "desc" },
    );
    expect(filtered).toHaveLength(1);
    expect(filtered[0].uid).toBe("b");
  });

  it("sorts by name ascending", () => {
    const sorted = filterAndSortCollectionDepthRows(
      sampleRows,
      {},
      { key: "name", direction: "asc" },
    );
    expect(sorted.map((row) => row.uid)).toEqual(["a", "b"]);
  });
});
