import { countTradeItems } from "./useMatchesExplorer";

describe("useMatchesExplorer helpers", () => {
  it("counts trade items in lanes", () => {
    const total = countTradeItems({
      lanes: [
        {
          id: "dun",
          theyCanSend: [{ skuId: "A", extras: 1 }],
          youCanSend: [{ skuId: "B", owned: 2, extras: 1 }],
        },
      ],
    });
    expect(total).toBe(2);
  });
});
