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
});
