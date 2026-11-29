import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useDataQualityReport } from "./useDataQualityReport";

const fetchAllCollectionEntries = vi.hoisted(() => vi.fn());

vi.mock("./fetchAllCollectionEntries", () => ({
  fetchAllCollectionEntries: (...args) => fetchAllCollectionEntries(...args),
}));

const COLLECTORS = [{ uid: "user-a", displayName: "Ada" }];

beforeEach(() => {
  vi.clearAllMocks();
  fetchAllCollectionEntries.mockResolvedValue([
    { id: "ok", ownerUid: "user-a", skuId: "LT24-ELS-01-DUN" },
  ]);
});

describe("useDataQualityReport", () => {
  it("loads entries once when enabled", async () => {
    const { result } = renderHook(() => useDataQualityReport(true, COLLECTORS));

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(fetchAllCollectionEntries).toHaveBeenCalledTimes(1);
    expect(result.current.entriesScanned).toBe(1);
    expect(result.current.failedImportsTracked).toBe(false);
  });

  it("refresh triggers another fetch", async () => {
    const { result } = renderHook(() => useDataQualityReport(true, COLLECTORS));

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    await act(async () => {
      await result.current.refresh();
    });

    expect(fetchAllCollectionEntries).toHaveBeenCalledTimes(2);
  });
});
