import { renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useImportsReport } from "./useImportsReport";

const mockHttpsCallable = vi.hoisted(() => vi.fn());
const mockCallable = vi.hoisted(() => vi.fn());

vi.mock("firebase/functions", () => ({
  httpsCallable: (...args) => mockHttpsCallable(...args),
}));

vi.mock("../../../lib/firebase.js", () => ({
  getFirebaseClient: () => ({ functions: {} }),
}));

describe("useImportsReport", () => {
  it("loads the admin imports report once when enabled", async () => {
    mockHttpsCallable.mockReturnValue(mockCallable);
    mockCallable.mockResolvedValue({ data: { period: { utcDay: "2026-03-15" } } });

    const { result } = renderHook(() => useImportsReport(true));

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(mockHttpsCallable).toHaveBeenCalledWith({}, "getAdminImportsReport");
    expect(result.current.report).toEqual({ period: { utcDay: "2026-03-15" } });
  });
});
