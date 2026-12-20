import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DEFAULT_MATCH_KEEP_BY_LANE } from "../lib/userPreferences.js";
import { useTradeShare } from "./useTradeShare.js";

const enablePublicShareMock = vi.fn();
const refreshPublicShareMock = vi.fn();
const generateShareIdMock = vi.fn(() => "generated-id");

vi.mock("../lib/tradeShares.js", () => ({
  buildShareDocument: vi.fn(() => ({ ownerUid: "user-1", iso: "", uft: "" })),
  enablePublicShare: (...args) => enablePublicShareMock(...args),
  generateShareId: (...args) => generateShareIdMock(...args),
  refreshPublicShare: (...args) => refreshPublicShareMock(...args),
  revokePublicShare: vi.fn(),
}));

const baseArgs = {
  userId: "user-1",
  entries: [],
  matchKeep: DEFAULT_MATCH_KEEP_BY_LANE,
  displayName: "Pat",
  discordHandle: "",
  region: "",
  publicShareId: null,
};

describe("useTradeShare", () => {
  it("ignores overlapping enableShare calls", async () => {
    let resolveEnable;
    enablePublicShareMock.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveEnable = () => resolve();
        }),
    );

    const { result } = renderHook(() => useTradeShare(baseArgs));

    let first;
    let second;
    await act(async () => {
      first = result.current.enableShare();
      second = result.current.enableShare();
    });

    expect(enablePublicShareMock).toHaveBeenCalledTimes(1);
    expect(result.current.operation).toBe("enabling");

    await act(async () => {
      resolveEnable();
      await Promise.all([first, second]);
    });

    expect(await first).toBe("generated-id");
    expect(await second).toBeNull();
    expect(result.current.operation).toBe("idle");
  });
});
