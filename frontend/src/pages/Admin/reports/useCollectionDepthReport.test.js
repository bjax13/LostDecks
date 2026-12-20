import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useCollectionDepthReport } from "./useCollectionDepthReport";

const fetchAllCollectionEntries = vi.hoisted(() => vi.fn());
const fetchIsoReportExcludedUids = vi.hoisted(() => vi.fn());
const dbState = vi.hoisted(() => ({ db: {} }));

vi.mock("./fetchAllCollectionEntries", () => ({
  fetchAllCollectionEntries: (...args) => fetchAllCollectionEntries(...args),
}));

vi.mock("./adminReportsConfig", () => ({
  fetchIsoReportExcludedUids: (...args) => fetchIsoReportExcludedUids(...args),
}));

vi.mock("../../../lib/firebase", () => dbState);

const COLLECTORS = [{ uid: "a", displayName: "Ada", email: "ada@example.com" }];

describe("useCollectionDepthReport", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    dbState.db = {};
    fetchAllCollectionEntries.mockResolvedValue([
      { ownerUid: "a", skuId: "LT24-ELS-01-DUN", quantity: 1 },
    ]);
    fetchIsoReportExcludedUids.mockResolvedValue([]);
  });

  it("loads rows on mount when enabled", async () => {
    const { result } = renderHook(() => useCollectionDepthReport(true, COLLECTORS));

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.rows).toHaveLength(1);
    expect(result.current.rows[0].distinctCatalogSkus).toBe(1);
    expect(fetchAllCollectionEntries).toHaveBeenCalledTimes(1);
    expect(fetchIsoReportExcludedUids).toHaveBeenCalledTimes(1);
  });

  it("refresh reloads collection data", async () => {
    const { result } = renderHook(() => useCollectionDepthReport(true, COLLECTORS));
    await waitFor(() => expect(result.current.loading).toBe(false));

    fetchAllCollectionEntries.mockResolvedValue([
      { ownerUid: "a", skuId: "LT24-ELS-01-DUN", quantity: 1 },
      { ownerUid: "a", skuId: "LT24-ELS-01-FOIL", quantity: 1 },
    ]);

    await act(async () => {
      await result.current.refresh();
    });

    expect(result.current.rows[0].distinctCatalogSkus).toBe(2);
    expect(fetchAllCollectionEntries).toHaveBeenCalledTimes(2);
  });

  it("skips loading when disabled", async () => {
    const { result } = renderHook(() => useCollectionDepthReport(false, COLLECTORS));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(fetchAllCollectionEntries).not.toHaveBeenCalled();
  });
});
