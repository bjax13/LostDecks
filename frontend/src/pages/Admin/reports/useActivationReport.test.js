import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useActivationReport } from "./useActivationReport";

const httpsCallableMock = vi.hoisted(() => vi.fn());

vi.mock("firebase/functions", () => ({
  httpsCallable: (...args) => httpsCallableMock(...args),
}));

vi.mock("../../../lib/firebase", () => ({
  functions: {},
}));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("useActivationReport", () => {
  it("loads account rows on mount and exposes aggregates", async () => {
    const callable = vi.fn().mockResolvedValue({
      data: {
        accounts: [
          {
            uid: "a",
            signedUpAtMs: Date.UTC(2025, 0, 6),
            earliestCurrentItemAtMs: Date.UTC(2025, 0, 7),
          },
        ],
      },
    });
    httpsCallableMock.mockReturnValue(callable);

    const { result } = renderHook(() => useActivationReport(true));

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(httpsCallableMock).toHaveBeenCalledWith({}, "getAdminActivationReport");
    expect(result.current.weeklyRows).toHaveLength(1);
    expect(result.current.timeToEarliestCurrentItem.sampleSize).toBe(1);
    expect(result.current.error).toBeNull();
  });

  it("refresh triggers another fetch", async () => {
    const callable = vi.fn().mockResolvedValue({ data: { accounts: [] } });
    httpsCallableMock.mockReturnValue(callable);

    const { result } = renderHook(() => useActivationReport(true));
    await waitFor(() => expect(result.current.loading).toBe(false));

    await result.current.refresh();
    expect(callable).toHaveBeenCalledTimes(2);
  });
});
