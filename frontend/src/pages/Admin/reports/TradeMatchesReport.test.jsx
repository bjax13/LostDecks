import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { TradeMatchesReport } from "./TradeMatchesReport";

const mockUseAdminTradeMatchesReport = vi.hoisted(() => vi.fn());

vi.mock("./useAdminTradeMatchesReport", () => ({
  useAdminTradeMatchesReport: (...args) => mockUseAdminTradeMatchesReport(...args),
}));

const COLLECTORS = [
  { uid: "left", displayName: "Lefty" },
  { uid: "right", displayName: "Righty" },
];

describe("TradeMatchesReport", () => {
  it("renders pair rows and matched SKU counts", () => {
    mockUseAdminTradeMatchesReport.mockReturnValue({
      pairs: [
        {
          leftUid: "left",
          rightUid: "right",
          matchCount: 2,
          lanes: [
            {
              id: "foil",
              leftCanSend: [{ skuId: "LT24-ELS-01-FOIL", extras: 1, owned: 1 }],
              rightCanSend: [{ skuId: "LT24-HLD-01-FOIL", extras: 1, owned: 2 }],
            },
          ],
        },
      ],
      excludedUids: [],
      truncated: false,
      totalPairCount: 1,
      loading: false,
      refreshing: false,
      error: null,
      accountUidFilter: "",
      setAccountUidFilter: vi.fn(),
      refresh: vi.fn(),
      displayNameForUid: (uid) => (uid === "left" ? "Lefty" : "Righty"),
      displayNameForSku: (skuId) => skuId,
      filterAndSortPairs: (_filters, _sort) => [
        {
          leftUid: "left",
          rightUid: "right",
          matchCount: 2,
          lanes: [
            {
              id: "foil",
              leftCanSend: [{ skuId: "LT24-ELS-01-FOIL", extras: 1, owned: 1 }],
              rightCanSend: [{ skuId: "LT24-HLD-01-FOIL", extras: 1, owned: 2 }],
            },
          ],
        },
      ],
    });

    render(
      <MemoryRouter>
        <TradeMatchesReport collectors={COLLECTORS} collectorsLoading={false} />
      </MemoryRouter>,
    );

    expect(screen.getByRole("heading", { name: "Trade matches" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Lefty" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Righty" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "2" })).toBeInTheDocument();
    expect(screen.getAllByText("LT24-ELS-01-FOIL").length).toBeGreaterThan(0);
    expect(screen.getAllByText("LT24-HLD-01-FOIL").length).toBeGreaterThan(0);
  });
});
