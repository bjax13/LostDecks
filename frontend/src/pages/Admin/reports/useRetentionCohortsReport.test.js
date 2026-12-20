import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useRetentionCohortsReport } from "./useRetentionCohortsReport";

const mockHttpsCallable = vi.hoisted(() => vi.fn());
const firebaseState = vi.hoisted(() => ({ functions: { app: "test" } }));

vi.mock("firebase/functions", () => ({
  httpsCallable: (...args) => mockHttpsCallable(...args),
}));

vi.mock("../../../lib/firebase", () => firebaseState);

describe("useRetentionCohortsReport", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    firebaseState.functions = { app: "test" };
    const callable = vi.fn().mockResolvedValue({
      data: { cohorts: [{ cohortWeekStart: "2024-01-01", signups: 1 }], meta: {} },
    });
    mockHttpsCallable.mockReturnValue(callable);
  });

  it("loads once when enabled and supports refresh", async () => {
    const { result } = renderHook(() => useRetentionCohortsReport(true));

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      firebaseState.functions,
      "getAdminRetentionCohorts",
    );
    expect(result.current.payload?.cohorts).toHaveLength(1);

    await act(async () => {
      await result.current.refresh();
    });
    expect(mockHttpsCallable.mock.results[0].value).toHaveBeenCalledTimes(2);
  });

  it("does not load when disabled", async () => {
    const { result } = renderHook(() => useRetentionCohortsReport(false));
    expect(result.current.loading).toBe(false);
    expect(mockHttpsCallable).not.toHaveBeenCalled();
  });
});
