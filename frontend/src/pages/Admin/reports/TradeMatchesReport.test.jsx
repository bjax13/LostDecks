import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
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

  it("covers filters, empty piles, pagination, and error states", async () => {
    const user = userEvent.setup();
    const setAccountUidFilter = vi.fn();
    const refresh = vi.fn();
    const manyPairs = Array.from({ length: 26 }, (_, index) => ({
      leftUid: "left",
      rightUid: `right-${index}`,
      matchCount: index + 1,
      lanes:
        index === 0
          ? []
          : [
              {
                id: "foil",
                leftCanSend: [{ skuId: "LT24-ELS-01-FOIL", tradeFlags: ["iso"] }],
                rightCanSend: [],
              },
            ],
    }));

    mockUseAdminTradeMatchesReport.mockReturnValue({
      pairs: manyPairs,
      excludedUids: ["blocked"],
      truncated: true,
      totalPairCount: 40,
      loading: false,
      refreshing: false,
      error: null,
      accountUidFilter: "",
      setAccountUidFilter,
      refresh,
      displayNameForUid: (uid) => uid,
      displayNameForSku: (skuId) => skuId,
      filterAndSortPairs: () => manyPairs,
    });

    const { rerender } = render(
      <MemoryRouter>
        <TradeMatchesReport
          collectors={[
            { uid: "left", displayName: "  " },
            { uid: "blocked", displayName: "Blocked" },
          ]}
          collectorsLoading={false}
          collectorsError={new Error("directory down")}
        />
      </MemoryRouter>,
    );

    expect(screen.getByText(/could not load the directory/i)).toBeInTheDocument();
    expect(screen.getByText(/Showing the top 26 of 40/i)).toBeInTheDocument();
    expect(screen.getByText("blocked")).toBeInTheDocument();
    expect(screen.getAllByText("—").length).toBeGreaterThan(0);
    expect(screen.getAllByText(/\(iso\)/).length).toBeGreaterThan(0);

    await user.type(screen.getByPlaceholderText("Name, uid, or SKU"), "left");
    await user.type(screen.getByPlaceholderText("0"), "2");
    await user.selectOptions(screen.getByDisplayValue("Matched SKU count"), "left");
    await user.selectOptions(screen.getByDisplayValue("Descending"), "asc");
    await user.selectOptions(screen.getByDisplayValue("All collectors"), "left");
    expect(setAccountUidFilter).toHaveBeenCalledWith("left");
    await user.click(screen.getByRole("button", { name: "Refresh data" }));
    expect(refresh).toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByText(/Page 2/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Previous" }));

    mockUseAdminTradeMatchesReport.mockReturnValue({
      pairs: [],
      excludedUids: [],
      truncated: false,
      totalPairCount: 0,
      loading: false,
      refreshing: false,
      error: new Error("boom"),
      accountUidFilter: "left",
      setAccountUidFilter,
      refresh,
      displayNameForUid: (uid) => uid,
      displayNameForSku: (skuId) => skuId,
      filterAndSortPairs: () => [],
    });
    rerender(
      <MemoryRouter>
        <TradeMatchesReport collectors={COLLECTORS} collectorsLoading={false} />
      </MemoryRouter>,
    );
    expect(screen.getByText(/Failed to load trade matches report/i)).toBeInTheDocument();
  });

  it("shows the empty copy when filters hide every pair", () => {
    mockUseAdminTradeMatchesReport.mockReturnValue({
      pairs: [{ leftUid: "left", rightUid: "right", matchCount: 1, lanes: [] }],
      excludedUids: [],
      truncated: false,
      totalPairCount: 1,
      loading: false,
      refreshing: false,
      error: null,
      accountUidFilter: "",
      setAccountUidFilter: vi.fn(),
      refresh: vi.fn(),
      displayNameForUid: (uid) => uid,
      displayNameForSku: (skuId) => skuId,
      filterAndSortPairs: () => [],
    });

    render(
      <MemoryRouter>
        <TradeMatchesReport collectors={COLLECTORS} collectorsLoading={false} />
      </MemoryRouter>,
    );

    expect(screen.getByText("No mutual trade matches were found.")).toBeInTheDocument();
  });
});
