import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useGrowthReport } from "./useGrowthReport";

const mockHttpsCallable = vi.hoisted(() => vi.fn());
const firebaseState = vi.hoisted(() => ({ functions: { app: "test" } }));

vi.mock("firebase/functions", () => ({
  httpsCallable: (...args) => mockHttpsCallable(...args),
}));

vi.mock("../../../lib/firebase", () => firebaseState);

describe("useGrowthReport", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    firebaseState.functions = { app: "test" };
  });

  it("loads growth metrics once when enabled", async () => {
    const callable = vi.fn().mockResolvedValue({
      data: {
        fetchedAtMs: Date.parse("2024-03-20T00:00:00.000Z"),
        users: [
          {
            uid: "a",
            createdAtMs: Date.parse("2024-03-11T00:00:00.000Z"),
            lastActiveAtMs: Date.parse("2024-03-19T00:00:00.000Z"),
          },
        ],
      },
    });
    mockHttpsCallable.mockReturnValue(callable);

    const { result } = renderHook(() => useGrowthReport(true));

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(mockHttpsCallable).toHaveBeenCalledWith(firebaseState.functions, "getAdminGrowthReport");
    expect(result.current.report.totalAccounts).toBe(1);
    expect(result.current.error).toBeNull();
  });

  it("refresh fetches again without flipping initial loading", async () => {
    const callable = vi
      .fn()
      .mockResolvedValueOnce({
        data: { fetchedAtMs: Date.now(), users: [] },
      })
      .mockResolvedValueOnce({
        data: {
          fetchedAtMs: Date.now(),
          users: [{ uid: "b", createdAtMs: Date.now(), lastActiveAtMs: Date.now() }],
        },
      });
    mockHttpsCallable.mockReturnValue(callable);

    const { result } = renderHook(() => useGrowthReport(true));
    await waitFor(() => expect(result.current.loading).toBe(false));

    await result.current.refresh();
    await waitFor(() => expect(result.current.report.totalAccounts).toBe(1));
    expect(callable).toHaveBeenCalledTimes(2);
  });
});
