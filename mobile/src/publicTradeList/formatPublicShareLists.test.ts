import { encodeIsoSkuList, encodeUftSkuList } from "../lib/shareListEncoding";
import { formatPublicShareLists } from "./formatPublicShareLists";

describe("formatPublicShareLists", () => {
  it("formats iso and uft lines from encoded fields", () => {
    const iso = encodeIsoSkuList(["PIN-CF-01"]);
    const uft = encodeUftSkuList([{ skuId: "PIN-CF-02", quantity: 2 }]);
    const { iso: isoLines, uft: uftLines } = formatPublicShareLists({ iso, uft });
    expect(isoLines.length).toBe(1);
    expect(uftLines[0]).toMatch(/×2\)$/);
  });
});
