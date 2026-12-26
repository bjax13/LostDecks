import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useGlobalIsoReport } from "./useGlobalIsoReport";

const fetchAllIsoCollectionEntries = vi.hoisted(() => vi.fn());
const excludeUidFromIsoReport = vi.hoisted(() => vi.fn());
const unexcludeUidFromIsoReport = vi.hoisted(() => vi.fn());
const onSnapshot = vi.hoisted(() => vi.fn());
const dbState = vi.hoisted(() => ({ db: {} }));

vi.mock("./fetchIsoCollectionEntries", () => ({
  fetchAllIsoCollectionEntries: (...args) => fetchAllIsoCollectionEntries(...args),
}));

vi.mock("./adminReportsConfig", () => ({
  ADMIN_REPORTS_CONFIG_PATH: ["config", "adminReports"],
  excludeUidFromIsoReport: (...args) => excludeUidFromIsoReport(...args),
  unexcludeUidFromIsoReport: (...args) => unexcludeUidFromIsoReport(...args),
  parseIsoReportExcludedUids: (value) =>
    Array.isArray(value)
      ? value.filter((uid) => typeof uid === "string" && uid.trim().length > 0)
      : [],
}));

vi.mock("firebase/firestore", () => ({
  doc: vi.fn(() => "config-ref"),
  onSnapshot: (...args) => onSnapshot(...args),
}));

vi.mock("../../../lib/firebase", () => dbState);

describe("useGlobalIsoReport", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    dbState.db = {};
    fetchAllIsoCollectionEntries.mockResolvedValue([{ ownerUid: "a", skuId: "LT24-ELS-01-DUN" }]);
    onSnapshot.mockImplementation((_ref, onNext) => {
      onNext({ data: () => ({ isoReportExcludedUids: ["a"] }) });
      return vi.fn();
    });
    excludeUidFromIsoReport.mockResolvedValue(undefined);
    unexcludeUidFromIsoReport.mockResolvedValue(undefined);
  });

  it("loads ISO entries once and applies exclusions from the config listener", async () => {
    const { result } = renderHook(() =>
      useGlobalIsoReport(true, [{ uid: "a", displayName: "Ada" }]),
    );

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(fetchAllIsoCollectionEntries).toHaveBeenCalledTimes(1);
    expect(result.current.excludedUids).toEqual(["a"]);
    expect(result.current.rows).toHaveLength(0);
  });

  it("refreshes ISO entries on demand without attaching a collection listener", async () => {
    const { result } = renderHook(() => useGlobalIsoReport(true, []));

    await waitFor(() => expect(result.current.loading).toBe(false));
    fetchAllIsoCollectionEntries.mockResolvedValueOnce([
      { ownerUid: "b", skuId: "LT24-ELS-02-DUN" },
    ]);

    await result.current.refresh();
    await waitFor(() => expect(result.current.refreshing).toBe(false));
    await waitFor(() =>
      expect(result.current.rows.some((row) => row.skuId === "LT24-ELS-02-DUN")).toBe(true),
    );

    expect(fetchAllIsoCollectionEntries).toHaveBeenCalledTimes(2);
    expect(onSnapshot).toHaveBeenCalledTimes(2);
  });

  it("does not clear configSyncError while refreshing ISO data", async () => {
    onSnapshot.mockImplementation((_ref, _onNext, onError) => {
      queueMicrotask(() => onError(new Error("sync-down")));
      return vi.fn();
    });

    const { result } = renderHook(() => useGlobalIsoReport(true, []));
    await waitFor(() => expect(result.current.configSyncError?.message).toBe("sync-down"));

    await act(async () => {
      await result.current.refresh();
    });

    expect(result.current.configSyncError?.message).toBe("sync-down");
    expect(result.current.isoError).toBeNull();
  });

  it("re-subscribes the config listener on refresh and clears sync errors when it recovers", async () => {
    let shouldFail = true;
    const initialCalls = () => onSnapshot.mock.calls.length;

    onSnapshot.mockImplementation((_ref, onNext, onError) => {
      if (shouldFail) {
        queueMicrotask(() => onError(new Error("sync-down")));
      } else {
        queueMicrotask(() => onNext({ data: () => ({ isoReportExcludedUids: [] }) }));
      }
      return vi.fn();
    });

    const { result } = renderHook(() => useGlobalIsoReport(true, []));
    await waitFor(() => expect(result.current.configSyncError).toBeTruthy());

    shouldFail = false;
    const callsBeforeRefresh = onSnapshot.mock.calls.length;

    await act(async () => {
      await result.current.refresh();
    });

    await waitFor(() => expect(result.current.configSyncError).toBeNull());
    expect(onSnapshot.mock.calls.length).toBeGreaterThan(callsBeforeRefresh);
    expect(initialCalls()).toBeGreaterThan(0);
  });

  it("stays idle when the report is disabled", () => {
    const { result } = renderHook(() => useGlobalIsoReport(false, []));
    expect(result.current.loading).toBe(false);
    expect(result.current.rows).toEqual([]);
    expect(fetchAllIsoCollectionEntries).not.toHaveBeenCalled();
  });

  it("reports a configuration error when Firestore is missing", async () => {
    dbState.db = null;
    const { result } = renderHook(() => useGlobalIsoReport(true, []));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.isoError?.message).toBe("Firebase is not configured.");
  });

  it("surfaces load failures and exclusion writes", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    fetchAllIsoCollectionEntries.mockRejectedValueOnce("nope");
    const { result } = renderHook(() =>
      useGlobalIsoReport(true, [{ uid: "a", displayName: "Ada" }, { uid: "" }, null]),
    );
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.isoError?.message).toBe("Failed to load ISO entries.");

    fetchAllIsoCollectionEntries.mockResolvedValueOnce([]);
    await act(async () => {
      await result.current.refresh();
    });
    await act(async () => {
      await result.current.excludeAccount("a");
      await result.current.unexcludeAccount("a");
    });
    expect(excludeUidFromIsoReport).toHaveBeenCalledWith("a");
    expect(unexcludeUidFromIsoReport).toHaveBeenCalledWith("a");
    expect(result.current.displayNameForSku("missing-sku")).toBe("missing-sku");
    result.current.filterAndSortRows({}, {});
    consoleError.mockRestore();
  });
});
