import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const mockFetchOwned = vi.hoisted(() => vi.fn());
const mockFetchIso = vi.hoisted(() => vi.fn());
const mockOnSnapshot = vi.hoisted(() => vi.fn());

vi.mock("./fetchOwnedCollectionEntries", () => ({
  fetchAllOwnedCollectionEntries: (...args) => mockFetchOwned(...args),
}));

vi.mock("./fetchIsoCollectionEntries", () => ({
  fetchAllIsoCollectionEntries: (...args) => mockFetchIso(...args),
}));

vi.mock("firebase/firestore", () => ({
  doc: vi.fn(() => "config-ref"),
  onSnapshot: (...args) => mockOnSnapshot(...args),
}));

vi.mock("../../../lib/firebase", () => ({
  db: {},
}));

import { useOwnedVsWantedReport } from "./useOwnedVsWantedReport";

describe("useOwnedVsWantedReport", () => {
  it("loads owned and ISO entries and applies exclusions from config", async () => {
    mockFetchOwned.mockResolvedValue([
      { ownerUid: "a", skuId: "LT24-ELS-01-DUN" },
      { ownerUid: "b", skuId: "LT24-ELS-01-DUN" },
    ]);
    mockFetchIso.mockResolvedValue([{ ownerUid: "c", skuId: "LT24-ELS-02-DUN" }]);
    mockOnSnapshot.mockImplementation((_ref, onNext) => {
      onNext({ data: () => ({ isoReportExcludedUids: { b: true } }) });
      return vi.fn();
    });

    const { result } = renderHook(() => useOwnedVsWantedReport(true, 25));

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.ownedTop[0]).toMatchObject({
      skuId: "LT24-ELS-01-DUN",
      count: 1,
    });
    expect(result.current.excludedUids).toEqual(["b"]);
    expect(mockFetchOwned).toHaveBeenCalled();
    expect(mockFetchIso).toHaveBeenCalled();
  });

  it("refresh triggers another fetch", async () => {
    mockFetchOwned.mockResolvedValue([]);
    mockFetchIso.mockResolvedValue([]);
    mockOnSnapshot.mockImplementation((_ref, onNext) => {
      onNext({ data: () => ({}) });
      return vi.fn();
    });

    const { result } = renderHook(() => useOwnedVsWantedReport(true, 25));
    await waitFor(() => expect(result.current.loading).toBe(false));

    mockFetchOwned.mockClear();
    mockFetchIso.mockClear();

    await act(async () => {
      await result.current.refresh();
    });

    expect(mockFetchOwned).toHaveBeenCalledTimes(1);
    expect(mockFetchIso).toHaveBeenCalledTimes(1);
  });
});
