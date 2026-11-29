import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { ImportsReport } from "./ImportsReport";

const mockUseImportsReport = vi.hoisted(() => vi.fn());

vi.mock("./useImportsReport", () => ({
  useImportsReport: (...args) => mockUseImportsReport(...args),
}));

const SAMPLE_REPORT = {
  generatedAtMs: Date.now(),
  period: { utcDay: "2026-03-15", utcMonth: "2026-03" },
  csvBulkImport: {
    trackedInFirestore: false,
    notTrackedYet: ["importCount", "successRate", "itemsAdded"],
    analyticsEvent: "bulk_import_applied",
  },
  aiPhotoImport: {
    configSource: "defaults",
    caps: { perUserDailyCap: 20, perUserMonthlyCap: 100, globalDailyCap: 500 },
    globalToday: {
      date: "2026-03-15",
      photosUsed: 10,
      dailyCap: 500,
      utilizationPercent: 2,
    },
    usageUsers: {
      totalWithUsageDocs: 1,
      fetched: 1,
      fetchLimit: 500,
      truncated: false,
      activeToday: 1,
      activeThisMonth: 1,
      photosThisMonthSum: 42,
      photosThisMonthSumNote: null,
    },
    notTrackedYet: ["lifetimeAnalyzeCount", "successRate", "itemsAddedAfterConfirm"],
    notTrackedYetNote: "PostHog holds per-session outcomes.",
    topUsers: [
      {
        uid: "user-1",
        dailyCount: 2,
        monthlyCount: 42,
        dailyCap: 20,
        monthlyCap: 100,
        lastUsedAtMs: Date.now(),
      },
    ],
  },
};

describe("ImportsReport", () => {
  it("renders CSV not-tracked metrics and AI usage vs caps", () => {
    mockUseImportsReport.mockReturnValue({
      report: SAMPLE_REPORT,
      loading: false,
      refreshing: false,
      error: null,
      refresh: vi.fn(),
    });

    render(
      <MemoryRouter>
        <ImportsReport />
      </MemoryRouter>,
    );

    expect(screen.getByRole("heading", { name: /imports/i })).toBeInTheDocument();
    expect(screen.getByText(/import count/i)).toBeInTheDocument();
    expect(screen.getAllByText(/not tracked yet/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/photos analyzed today/i)).toBeInTheDocument();
    expect(screen.getByText("10 / 500")).toBeInTheDocument();
    expect(screen.getByText("user-1")).toBeInTheDocument();
  });

  it("calls refresh when the button is clicked", async () => {
    const refresh = vi.fn();
    mockUseImportsReport.mockReturnValue({
      report: SAMPLE_REPORT,
      loading: false,
      refreshing: false,
      error: null,
      refresh,
    });

    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <ImportsReport />
      </MemoryRouter>,
    );

    await user.click(screen.getByRole("button", { name: /^refresh$/i }));
    expect(refresh).toHaveBeenCalledTimes(1);
  });
});
