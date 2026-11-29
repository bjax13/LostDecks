import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TestMemoryRouter } from "../../../test/router.jsx";
import { DATA_QUALITY_REASON } from "./aggregateDataQualityReport";
import { DataQualityReport } from "./DataQualityReport";

const mockUseDataQualityReport = vi.hoisted(() => vi.fn());

vi.mock("./useDataQualityReport", () => ({
  useDataQualityReport: (...args) => mockUseDataQualityReport(...args),
}));

const COLLECTORS = [{ uid: "user-a", displayName: "Ada", email: "ada@example.com" }];

function setupHook(overrides = {}) {
  const refresh = vi.fn();
  mockUseDataQualityReport.mockReturnValue({
    totalMismatchCount: 1,
    countsByReason: { [DATA_QUALITY_REASON.UNKNOWN_SKU]: 1 },
    failedImportsTracked: false,
    entriesScanned: 10,
    loading: false,
    refreshing: false,
    loadError: null,
    refresh,
    filterIssues: () => ({
      rows: [
        {
          entryId: "user-a_BAD",
          ownerUid: "user-a",
          accountLabel: "Ada",
          reason: DATA_QUALITY_REASON.UNKNOWN_SKU,
          reasonLabel: "Unknown catalog SKU",
          detail: 'SKU "BAD" is not in the catalog.',
        },
      ],
      totalFiltered: 1,
      truncated: false,
    }),
    ...overrides,
  });
  return { refresh };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("DataQualityReport", () => {
  it("renders mismatch rows and not-tracked import note", () => {
    setupHook();
    render(
      <TestMemoryRouter>
        <DataQualityReport collectors={COLLECTORS} collectorsLoading={false} />
      </TestMemoryRouter>,
    );

    expect(screen.getByRole("heading", { name: /Errors & data quality/i })).toBeInTheDocument();
    expect(screen.getByText("Not tracked yet")).toBeInTheDocument();
    const table = screen.getByRole("table");
    expect(within(table).getByText("Ada")).toBeInTheDocument();
    expect(within(table).getByText(/SKU "BAD"/)).toBeInTheDocument();
  });

  it("calls refresh when the button is pressed", async () => {
    const user = userEvent.setup();
    const { refresh } = setupHook();
    render(
      <TestMemoryRouter>
        <DataQualityReport collectors={COLLECTORS} collectorsLoading={false} />
      </TestMemoryRouter>,
    );

    await user.click(screen.getByRole("button", { name: "Refresh data" }));
    expect(refresh).toHaveBeenCalled();
  });
});
