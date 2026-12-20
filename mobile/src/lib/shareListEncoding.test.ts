import {
  encodeIsoSkuList,
  encodeUftSkuList,
  isValidShareIsoField,
  isValidShareUftField,
} from "./shareListEncoding";

describe("shareListEncoding", () => {
  it("round-trips iso list validation", () => {
    const iso = encodeIsoSkuList(["PIN-CF-01"]);
    expect(isValidShareIsoField(iso)).toBe(true);
  });

  it("round-trips uft list validation", () => {
    const uft = encodeUftSkuList([{ skuId: "PIN-CF-01", quantity: 2 }]);
    expect(isValidShareUftField(uft)).toBe(true);
  });
});
