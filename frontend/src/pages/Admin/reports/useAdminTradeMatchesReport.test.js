import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAdminTradeMatchesReport } from "./useAdminTradeMatchesReport";

const mockCallable = vi.hoisted(() => vi.fn());

vi.mock("firebase/functions", () => ({
  httpsCallable: () => mockCallable,
}));

vi.mock("../../../lib/firebase", () => ({
  functions: {},
}));

describe("useAdminTradeMatchesReport", () => {
  beforeEach(() => {
    mockCallable.mockReset();
  });

  it("loads pairs on mount when enabled", async () => {
    mockCallable.mockResolvedValue({
      data: {
        pairs: [{ leftUid: "a", rightUid: "b", matchCount: 2, lanes: [] }],
        excludedUids: [],
        truncated: false,
        totalPairCount: 1,
      },
    });

    const { result } = renderHook(() =>
      useAdminTradeMatchesReport(true, [{ uid: "a", displayName: "Ada" }]),
    );

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.pairs).toHaveLength(1);
    expect(result.current.displayNameForUid("a")).toBe("Ada");
  });

  it("refetches when refresh is called", async () => {
    mockCallable.mockResolvedValue({
      data: { pairs: [], excludedUids: [], truncated: false, totalPairCount: 0 },
    });

    const { result } = renderHook(() => useAdminTradeMatchesReport(true, []));

    await waitFor(() => expect(result.current.loading).toBe(false));
    mockCallable.mockClear();

    await act(async () => {
      await result.current.refresh();
    });

    expect(mockCallable).toHaveBeenCalledTimes(1);
  });
});
