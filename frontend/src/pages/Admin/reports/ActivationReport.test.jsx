import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TestMemoryRouter } from "../../../test/router.jsx";
import { ActivationReport } from "./ActivationReport";

const mockUseActivationReport = vi.hoisted(() => vi.fn());

vi.mock("./useActivationReport", () => ({
  useActivationReport: (...args) => mockUseActivationReport(...args),
}));

function setupHook(overrides = {}) {
  const refresh = vi.fn();
  mockUseActivationReport.mockReturnValue({
    weeklyRows: [
      {
        weekStartMs: Date.UTC(2025, 0, 6),
        label: "Jan 6, 2025",
        signups: 2,
        withCurrentItem: 1,
        currentItemShare: 0.5,
      },
    ],
    timeToEarliestCurrentItem: {
      medianMs: 3_600_000,
      sampleSize: 1,
      buckets: [
        { id: "under1h", label: "Under 1 hour", count: 0 },
        { id: "under24h", label: "1–24 hours", count: 1 },
        { id: "under7d", label: "1–7 days", count: 0 },
        { id: "under30d", label: "7–30 days", count: 0 },
        { id: "over30d", label: "Over 30 days", count: 0 },
      ],
    },
    accountsMissingSignup: 0,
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

describe("ActivationReport", () => {
  it("renders weekly activation and timing sections", () => {
    setupHook();
    render(
      <TestMemoryRouter initialEntries={["/admin/reports/activation"]}>
        <ActivationReport />
      </TestMemoryRouter>,
    );

    expect(
      screen.getByRole("heading", { name: "Activation (current collection)" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Median:/)).toBeInTheDocument();
    const weeklyTable = screen.getByRole("table", {
      name: /Weekly share with at least one current collection item/i,
    });
    expect(within(weeklyTable).getByText("50%")).toBeInTheDocument();
  });

  it("calls refresh when the button is pressed", async () => {
    const user = userEvent.setup();
    const { refresh } = setupHook();
    render(
      <TestMemoryRouter>
        <ActivationReport />
      </TestMemoryRouter>,
    );

    await user.click(screen.getByRole("button", { name: "Refresh" }));
    expect(refresh).toHaveBeenCalled();
  });

  it("shows an error banner when loading fails", () => {
    setupHook({
      error: new Error("nope"),
      weeklyRows: [],
      timeToEarliestCurrentItem: { medianMs: null, sampleSize: 0, buckets: [] },
    });
    render(
      <TestMemoryRouter>
        <ActivationReport />
      </TestMemoryRouter>,
    );

    expect(screen.getByRole("alert")).toHaveTextContent("nope");
  });
});
