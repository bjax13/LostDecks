import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TestMemoryRouter } from "../../../test/router.jsx";
import { GrowthReport } from "./GrowthReport";

const mockUseGrowthReport = vi.hoisted(() => vi.fn());

vi.mock("./useGrowthReport", () => ({
  useGrowthReport: (...args) => mockUseGrowthReport(...args),
}));

function setupHook(overrides = {}) {
  const refresh = vi.fn();
  mockUseGrowthReport.mockReturnValue({
    report: {
      weeklySignups: [
        { weekStartMs: 1, label: "Mar 4, 2024", count: 2 },
        { weekStartMs: 2, label: "Mar 11, 2024", count: 0 },
      ],
      active7Day: 5,
      active30Day: 12,
      totalAccounts: 20,
      accountsWithSignup: 19,
      referenceMs: Date.parse("2024-03-20T12:00:00.000Z"),
    },
    loading: false,
    refreshing: false,
    error: null,
    refresh,
    ...overrides,
  });
  return { refresh };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("GrowthReport", () => {
  it("renders signup weeks, active totals, and the activity definition", () => {
    setupHook();
    render(
      <TestMemoryRouter>
        <GrowthReport />
      </TestMemoryRouter>,
    );

    expect(screen.getByRole("heading", { name: "Growth" })).toBeInTheDocument();
    expect(screen.getByText(/lastSignInTime/i)).toBeInTheDocument();
    expect(screen.getByText(/not tracked yet/i)).toBeInTheDocument();
    expect(screen.getByText("5")).toBeInTheDocument();
    expect(screen.getByText("12")).toBeInTheDocument();

    const table = screen.getByRole("table");
    expect(within(table).getByText("Mar 4, 2024")).toBeInTheDocument();
    expect(within(table).getByText("2")).toBeInTheDocument();
  });

  it("calls refresh when Refresh is clicked", async () => {
    const user = userEvent.setup();
    const { refresh } = setupHook();
    render(
      <TestMemoryRouter>
        <GrowthReport />
      </TestMemoryRouter>,
    );

    await user.click(screen.getByRole("button", { name: "Refresh" }));
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("shows a load error message", () => {
    setupHook({ error: new Error("permission denied"), loading: false });
    render(
      <TestMemoryRouter>
        <GrowthReport />
      </TestMemoryRouter>,
    );

    expect(screen.getByText(/permission denied/i)).toBeInTheDocument();
  });
});
