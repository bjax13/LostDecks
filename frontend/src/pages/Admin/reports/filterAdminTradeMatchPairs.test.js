import { describe, expect, it } from "vitest";
import {
  filterAndSortAdminTradeMatchPairs,
  paginateAdminTradeMatchRows,
} from "./filterAdminTradeMatchPairs";

describe("filterAndSortAdminTradeMatchPairs", () => {
  const pairs = [
    {
      leftUid: "a",
      rightUid: "b",
      matchCount: 3,
      lanes: [{ id: "foil", leftCanSend: [{ skuId: "SKU-1" }], rightCanSend: [] }],
    },
    {
      leftUid: "a",
      rightUid: "c",
      matchCount: 1,
      lanes: [{ id: "dun", leftCanSend: [{ skuId: "SKU-2" }], rightCanSend: [] }],
    },
  ];

  it("filters by account and search", () => {
    const filtered = filterAndSortAdminTradeMatchPairs(
      pairs,
      { accountUid: "c", search: "SKU-2" },
      { key: "matchCount", direction: "desc" },
      (uid) => uid.toUpperCase(),
    );
    expect(filtered).toHaveLength(1);
    expect(filtered[0].rightUid).toBe("c");
  });

  it("paginates filtered rows", () => {
    const page = paginateAdminTradeMatchRows(pairs, 0, 1);
    expect(page.rows).toHaveLength(1);
    expect(page.hasNext).toBe(true);
    expect(page.totalPages).toBe(2);
  });

  it("filters by min count and sorts by left, right, pair, and ascending count", () => {
    expect(
      filterAndSortAdminTradeMatchPairs(pairs, { minMatchCount: 2 }, { key: "matchCount" }),
    ).toHaveLength(1);
    expect(
      filterAndSortAdminTradeMatchPairs(
        pairs,
        { accountUid: "z" },
        { key: "left", direction: "asc" },
      ),
    ).toHaveLength(0);
    expect(
      filterAndSortAdminTradeMatchPairs(
        pairs,
        { search: "SKU-1" },
        { key: "left", direction: "asc" },
        (uid) => uid,
      )[0].rightUid,
    ).toBe("b");
    expect(
      filterAndSortAdminTradeMatchPairs(pairs, {}, { key: "right", direction: "asc" }).map(
        (pair) => pair.rightUid,
      ),
    ).toEqual(["b", "c"]);
    expect(
      filterAndSortAdminTradeMatchPairs(pairs, {}, { key: "pair", direction: "desc" }).map(
        (pair) => pair.rightUid,
      ),
    ).toEqual(["c", "b"]);
    expect(
      filterAndSortAdminTradeMatchPairs(pairs, {}, { key: "matchCount", direction: "asc" })[0]
        .matchCount,
    ).toBe(1);
  });

  it("falls back to default page size and ignores invalid page numbers", () => {
    const fallback = paginateAdminTradeMatchRows(pairs, Number.NaN, 0);
    expect(fallback.page).toBe(0);
    expect(fallback.pageSize).toBe(25);
    const capped = paginateAdminTradeMatchRows(pairs, 0, 200);
    expect(capped.pageSize).toBe(100);
    expect(capped.hasPrevious).toBe(false);
  });
});
