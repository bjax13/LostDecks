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

  it("ignores stale callable responses when account filter changes mid-flight", async () => {
    /** @type {(value: unknown) => void} */
    let resolveSlowRequest;
    const slowRequest = new Promise((resolve) => {
      resolveSlowRequest = resolve;
    });

    mockCallable
      .mockImplementationOnce(() => slowRequest)
      .mockResolvedValueOnce({
        data: {
          pairs: [{ leftUid: "filtered", rightUid: "peer", matchCount: 1, lanes: [] }],
          excludedUids: [],
          truncated: false,
          totalPairCount: 1,
        },
      });

    const { result } = renderHook(() => useAdminTradeMatchesReport(true, []));

    await waitFor(() => expect(mockCallable).toHaveBeenCalledTimes(1));

    await act(async () => {
      result.current.setAccountUidFilter("filtered");
    });

    await waitFor(() => expect(mockCallable).toHaveBeenCalledTimes(2));

    await act(async () => {
      resolveSlowRequest({
        data: {
          pairs: [{ leftUid: "stale", rightUid: "ghost", matchCount: 9, lanes: [] }],
          excludedUids: [],
          truncated: false,
          totalPairCount: 1,
        },
      });
    });

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.pairs).toEqual([
      { leftUid: "filtered", rightUid: "peer", matchCount: 1, lanes: [] },
    ]);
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
