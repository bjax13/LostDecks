import { describe, expect, it } from "vitest";
import { aggregateGlobalIsoReport, filterAndSortIsoReportRows } from "./aggregateIsoReport";

describe("aggregateGlobalIsoReport", () => {
  const collectors = new Map([
    ["a", { uid: "a", displayName: "Ada", email: "ada@example.com" }],
    ["b", { uid: "b", displayName: "Bee", email: "bee@example.com" }],
    ["c", { uid: "c", displayName: "Cam", email: "cam@example.com" }],
  ]);

  it("groups ISO entries by sku and counts distinct accounts", () => {
    const rows = aggregateGlobalIsoReport(
      [
        { ownerUid: "a", skuId: "LT24-ELS-01-DUN" },
        { ownerUid: "b", skuId: "LT24-ELS-01-DUN" },
        { ownerUid: "c", skuId: "LT24-ELS-02-DUN" },
      ],
      collectors,
      [],
    );

    expect(rows).toHaveLength(2);
    const hot = rows.find((row) => row.skuId === "LT24-ELS-01-DUN");
    expect(hot?.count).toBe(2);
    expect(hot?.accounts.map((account) => account.uid).sort()).toEqual(["a", "b"]);
  });

  it("drops excluded accounts from every row", () => {
    const rows = aggregateGlobalIsoReport(
      [
        { ownerUid: "a", skuId: "LT24-ELS-01-DUN" },
        { ownerUid: "b", skuId: "LT24-ELS-01-DUN" },
      ],
      collectors,
      ["b"],
    );

    expect(rows).toHaveLength(1);
    expect(rows[0].count).toBe(1);
    expect(rows[0].accounts[0].uid).toBe("a");
  });

  it("deduplicates multiple ISO docs for the same owner and sku", () => {
    const rows = aggregateGlobalIsoReport(
      [
        { ownerUid: "a", skuId: "LT24-ELS-01-DUN" },
        { ownerUid: "a", skuId: "LT24-ELS-01-DUN" },
      ],
      collectors,
      [],
    );

    expect(rows[0].count).toBe(1);
  });
});

describe("filterAndSortIsoReportRows", () => {
  const rows = [
    { skuId: "LT24-ELS-02-DUN", count: 1, accounts: [] },
    { skuId: "LT24-ELS-01-DUN", count: 3, accounts: [] },
  ];
  const label = (skuId) => (skuId.endsWith("01-DUN") ? "Alpha Card" : "Beta Card");

  it("filters by search and minimum count", () => {
    const filtered = filterAndSortIsoReportRows(
      rows,
      label,
      { search: "alpha", minCount: 2 },
      { key: "count", direction: "desc" },
    );
    expect(filtered).toHaveLength(1);
    expect(filtered[0].skuId).toBe("LT24-ELS-01-DUN");
  });

  it("sorts by name ascending", () => {
    const sorted = filterAndSortIsoReportRows(rows, label, {}, { key: "name", direction: "asc" });
    expect(sorted.map((row) => row.skuId)).toEqual(["LT24-ELS-01-DUN", "LT24-ELS-02-DUN"]);
  });
});
