import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TestMemoryRouter } from "../../../test/router.jsx";
import { CollectionDepthReport } from "./CollectionDepthReport";
import { getCatalogDepthTotals } from "./catalogDepthTotals";

const mockUseCollectionDepthReport = vi.hoisted(() => vi.fn());

vi.mock("./useCollectionDepthReport", () => ({
  useCollectionDepthReport: (...args) => mockUseCollectionDepthReport(...args),
}));

const COLLECTORS = [{ uid: "a", displayName: "Ada", email: "ada@example.com" }];

function setupHook(overrides = {}) {
  const catalog = getCatalogDepthTotals();
  mockUseCollectionDepthReport.mockReturnValue({
    rows: [
      {
        uid: "a",
        displayName: "Ada",
        email: "ada@example.com",
        distinctCatalogSkus: 42,
        catalogPercent: 9.8,
        cardSkusOwned: 30,
        cardSkusTotal: catalog.totalCardSkus,
        pinSkusOwned: 12,
        pinSkusTotal: catalog.totalPinSkus,
        histogramBucket: "11–50",
      },
    ],
    catalog,
    excludedCount: 0,
    histogram: [
      { label: "0", count: 0 },
      { label: "1–10", count: 0 },
      { label: "11–50", count: 1 },
    ],
    loading: false,
    refreshing: false,
    loadError: null,
    refresh: vi.fn(),
    filterAndSortRows: (_filters, _sort) => [
      {
        uid: "a",
        displayName: "Ada",
        email: "ada@example.com",
        distinctCatalogSkus: 42,
        catalogPercent: 9.8,
        cardSkusOwned: 30,
        cardSkusTotal: catalog.totalCardSkus,
        pinSkusOwned: 12,
        pinSkusTotal: catalog.totalPinSkus,
        histogramBucket: "11–50",
      },
    ],
    ...overrides,
  });
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("CollectionDepthReport", () => {
  it("renders histogram, catalog totals, and account rows", () => {
    setupHook();
    render(
      <TestMemoryRouter>
        <CollectionDepthReport collectors={COLLECTORS} collectorsLoading={false} />
      </TestMemoryRouter>,
    );

    expect(screen.getByRole("heading", { name: "Collection depth" })).toBeInTheDocument();
    expect(screen.getByText(/Distinct catalog SKUs per account/i)).toBeInTheDocument();
    const table = screen.getByRole("table");
    expect(within(table).getByRole("columnheader", { name: "Card SKUs" })).toBeInTheDocument();
    expect(within(table).getByText("Ada")).toBeInTheDocument();
    expect(within(table).getByText("42")).toBeInTheDocument();
    expect(
      within(table).getByText(`30 / ${getCatalogDepthTotals().totalCardSkus}`),
    ).toBeInTheDocument();
  });

  it("calls refresh and reloadCollectors when the button is pressed", async () => {
    const refresh = vi.fn();
    const reloadCollectors = vi.fn();
    setupHook({ refresh });
    const user = userEvent.setup();

    render(
      <TestMemoryRouter>
        <CollectionDepthReport
          collectors={COLLECTORS}
          collectorsLoading={false}
          reloadCollectors={reloadCollectors}
        />
      </TestMemoryRouter>,
    );

    await user.click(screen.getByRole("button", { name: /Refresh data/i }));
    expect(reloadCollectors).toHaveBeenCalledTimes(1);
    expect(refresh).toHaveBeenCalledTimes(1);
  });
});
