import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TestMemoryRouter } from "../../../test/router.jsx";
import { GlobalIsoReport } from "./GlobalIsoReport";

const mockUseGlobalIsoReport = vi.hoisted(() => vi.fn());

vi.mock("./useGlobalIsoReport", () => ({
  useGlobalIsoReport: (...args) => mockUseGlobalIsoReport(...args),
}));

const COLLECTORS = [
  { uid: "a", displayName: "Ada", email: "ada@example.com" },
  { uid: "b", displayName: "Bee", email: "bee@example.com" },
];

function setupHook(overrides = {}) {
  const excludeAccount = vi.fn().mockResolvedValue(undefined);
  const unexcludeAccount = vi.fn().mockResolvedValue(undefined);
  mockUseGlobalIsoReport.mockReturnValue({
    rows: [
      {
        skuId: "LT24-ELS-01-DUN",
        count: 2,
        accounts: [
          { uid: "a", displayName: "Ada" },
          { uid: "b", displayName: "Bee" },
        ],
      },
    ],
    excludedUids: [],
    loading: false,
    isoError: null,
    configSyncError: null,
    configBusy: false,
    displayNameForSku: (skuId) => (skuId === "LT24-ELS-01-DUN" ? "Alpha" : skuId),
    filterAndSortRows: (filters, sort) => {
      let rows = [
        {
          skuId: "LT24-ELS-01-DUN",
          count: 2,
          accounts: [
            { uid: "a", displayName: "Ada", email: "ada@example.com" },
            { uid: "b", displayName: "Bee", email: "bee@example.com" },
          ],
        },
      ];
      if (filters?.minCount >= 3) {
        rows = [];
      }
      return rows;
    },
    refreshing: false,
    refresh: vi.fn(),
    excludeAccount,
    unexcludeAccount,
    ...overrides,
  });
  return { excludeAccount, unexcludeAccount };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("GlobalIsoReport", () => {
  it("renders aggregated ISO rows and calls exclude", async () => {
    const user = userEvent.setup();
    const { excludeAccount } = setupHook();
    render(
      <TestMemoryRouter>
        <GlobalIsoReport collectors={COLLECTORS} collectorsLoading={false} />
      </TestMemoryRouter>,
    );

    expect(screen.getByRole("heading", { name: "Global In Search Of (ISO)" })).toBeInTheDocument();
    const table = screen.getByRole("table");
    expect(within(table).getByText("Alpha")).toBeInTheDocument();
    expect(within(table).getByText("2")).toBeInTheDocument();

    const excludeButtons = within(table).getAllByRole("button", { name: "Exclude account" });
    await user.click(excludeButtons[0]);
    expect(excludeAccount).toHaveBeenCalledWith("a");
  });

  it("keeps the ISO table visible when only exclusion sync fails", () => {
    setupHook({
      configSyncError: new Error("permission-denied"),
    });
    render(
      <TestMemoryRouter>
        <GlobalIsoReport collectors={COLLECTORS} collectorsLoading={false} />
      </TestMemoryRouter>,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(/Exclusion list may be out of sync/);
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.getByText("Alpha")).toBeInTheDocument();
  });

  it("shows a notice when collector directory loading fails", () => {
    setupHook();
    render(
      <TestMemoryRouter>
        <GlobalIsoReport
          collectors={[]}
          collectorsLoading={false}
          collectorsError={new Error("permission-denied")}
        />
      </TestMemoryRouter>,
    );
    expect(screen.getByRole("status")).toHaveTextContent(/Collector names may be incomplete/);
    expect(screen.getByText(/permission-denied/)).toBeInTheDocument();
  });

  it("shows excluded accounts with include again", async () => {
    const user = userEvent.setup();
    const { unexcludeAccount } = setupHook({
      excludedUids: ["b"],
      rows: [
        {
          skuId: "LT24-ELS-01-DUN",
          count: 1,
          accounts: [{ uid: "a", displayName: "Ada", email: "ada@example.com" }],
        },
      ],
      filterAndSortRows: () => [
        {
          skuId: "LT24-ELS-01-DUN",
          count: 1,
          accounts: [{ uid: "a", displayName: "Ada", email: "ada@example.com" }],
        },
      ],
    });

    render(
      <TestMemoryRouter>
        <GlobalIsoReport collectors={COLLECTORS} collectorsLoading={false} />
      </TestMemoryRouter>,
    );

    expect(screen.getByText(/Bee/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Include again" }));
    expect(unexcludeAccount).toHaveBeenCalledWith("b");
  });

  it("updates search, minimum, sort, direction, and refresh", async () => {
    const user = userEvent.setup();
    const refresh = vi.fn();
    setupHook({ refresh });
    render(
      <TestMemoryRouter>
        <GlobalIsoReport collectors={COLLECTORS} collectorsLoading={false} />
      </TestMemoryRouter>,
    );

    await user.type(screen.getByPlaceholderText("e.g. Elsecaller or LT24-ELS"), "Alpha");
    await user.type(screen.getByPlaceholderText("0"), "1");
    await user.selectOptions(screen.getByDisplayValue("Account count"), "name");
    await user.selectOptions(screen.getByDisplayValue("Descending"), "asc");
    await user.click(screen.getByRole("button", { name: "Refresh data" }));
    expect(refresh).toHaveBeenCalled();
  });
});
