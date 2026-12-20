import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TestMemoryRouter } from "../../../test/router.jsx";
import { OwnedVsWantedReport } from "./OwnedVsWantedReport";

const mockUseOwnedVsWantedReport = vi.hoisted(() => vi.fn());

vi.mock("./useOwnedVsWantedReport", () => ({
  useOwnedVsWantedReport: (...args) => mockUseOwnedVsWantedReport(...args),
}));

function setupHook(overrides = {}) {
  const refresh = vi.fn();
  mockUseOwnedVsWantedReport.mockReturnValue({
    ownedTop: [
      { skuId: "LT24-ELS-01-DUN", count: 10 },
      { skuId: "LT24-ELS-02-DUN", count: 5 },
    ],
    isoTop: [
      { skuId: "LT24-ELS-02-DUN", count: 8 },
      { skuId: "LT24-ELS-03-DUN", count: 4 },
    ],
    overlapSkuIds: ["LT24-ELS-02-DUN"],
    overlapSet: new Set(["LT24-ELS-02-DUN"]),
    totalOwnedSkus: 100,
    totalIsoSkus: 50,
    excludedUids: [],
    loading: false,
    refreshing: false,
    loadError: null,
    configSyncError: null,
    refresh,
    displayNameForSku: (skuId) =>
      ({
        "LT24-ELS-01-DUN": "Alpha",
        "LT24-ELS-02-DUN": "Beta",
        "LT24-ELS-03-DUN": "Gamma",
      })[skuId] ?? skuId,
    ...overrides,
  });
  return { refresh };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("OwnedVsWantedReport", () => {
  it("renders both ranked lists and overlap highlighting", () => {
    setupHook();
    render(
      <TestMemoryRouter>
        <OwnedVsWantedReport />
      </TestMemoryRouter>,
    );

    expect(screen.getByRole("heading", { name: "Most owned vs most wanted" })).toBeInTheDocument();
    const tables = screen.getAllByRole("table");
    expect(tables).toHaveLength(2);

    const ownedTable = tables[0];
    expect(within(ownedTable).getByText("Beta")).toBeInTheDocument();
    expect(within(ownedTable).getByText("In both lists")).toBeInTheDocument();

    const isoTable = tables[1];
    expect(within(isoTable).getByText("Beta")).toBeInTheDocument();
    expect(within(isoTable).getAllByText("In both lists")).toHaveLength(1);
  });

  it("calls refresh when the button is pressed", async () => {
    const user = userEvent.setup();
    const { refresh } = setupHook();
    render(
      <TestMemoryRouter>
        <OwnedVsWantedReport />
      </TestMemoryRouter>,
    );

    await user.click(screen.getByRole("button", { name: "Refresh data" }));
    expect(refresh).toHaveBeenCalledTimes(1);
  });
});
