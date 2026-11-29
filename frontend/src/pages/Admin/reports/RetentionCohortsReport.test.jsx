import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TestMemoryRouter } from "../../../test/router.jsx";
import { RetentionCohortsReport } from "./RetentionCohortsReport";

const mockUseRetentionCohortsReport = vi.hoisted(() => vi.fn());

vi.mock("./useRetentionCohortsReport", () => ({
  useRetentionCohortsReport: (...args) => mockUseRetentionCohortsReport(...args),
}));

const SAMPLE_PAYLOAD = {
  cohorts: [
    {
      cohortWeekStart: "2024-01-08",
      signups: 4,
      weeks: {
        week1: { status: "complete", percent: 50, returned: 2, eligible: 4 },
        week4: { status: "pending", percent: null, returned: 0, eligible: 0 },
        week12: { status: "pending", percent: null, returned: 0, eligible: 0 },
      },
    },
  ],
  meta: {
    activityBasis: "collection_updated_at",
    returnedDefinition:
      "At least one collection entry updatedAt in the window (not browsing, sign-in, or PostHog page views).",
    dataLimitations: [
      {
        id: "latest_updated_at_per_entry",
        label: "Each collection row stores only its latest updatedAt.",
      },
    ],
    notTrackedInReport: [
      { id: "site_visits", label: "Site visits and page views (PostHog $pageview)" },
    ],
  },
};

beforeEach(() => {
  vi.clearAllMocks();
  mockUseRetentionCohortsReport.mockReturnValue({
    payload: SAMPLE_PAYLOAD,
    loading: false,
    refreshing: false,
    error: null,
    refresh: vi.fn(),
  });
});

describe("RetentionCohortsReport", () => {
  it("renders cohort rows and not-tracked callouts", async () => {
    const user = userEvent.setup();
    const refresh = vi.fn();
    mockUseRetentionCohortsReport.mockReturnValue({
      payload: SAMPLE_PAYLOAD,
      loading: false,
      refreshing: false,
      error: null,
      refresh,
    });

    render(
      <TestMemoryRouter>
        <RetentionCohortsReport />
      </TestMemoryRouter>,
    );

    expect(screen.getByRole("heading", { name: "Retention cohorts" })).toBeInTheDocument();
    expect(screen.getByText(/only browse/i)).toBeInTheDocument();
    expect(screen.getByText(/How to read these rates/i)).toBeInTheDocument();
    expect(screen.getByText(/Not tracked yet in this report/i)).toBeInTheDocument();
    expect(screen.getByText(/PostHog \$pageview/i)).toBeInTheDocument();

    const table = screen.getByRole("table");
    expect(within(table).getByText("4")).toBeInTheDocument();
    expect(within(table).getByText("50%")).toBeInTheDocument();
    expect(within(table).getAllByText("Pending").length).toBeGreaterThanOrEqual(2);

    await user.click(screen.getByRole("button", { name: /Refresh/i }));
    expect(refresh).toHaveBeenCalled();
  });

  it("shows loading state", () => {
    mockUseRetentionCohortsReport.mockReturnValue({
      payload: null,
      loading: true,
      refreshing: false,
      error: null,
      refresh: vi.fn(),
    });

    render(
      <TestMemoryRouter>
        <RetentionCohortsReport />
      </TestMemoryRouter>,
    );

    expect(screen.getByText(/Loading cohorts/i)).toBeInTheDocument();
  });
});
