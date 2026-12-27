import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_MATCH_KEEP_BY_LANE } from "../lib/userPreferences.js";
import { useTradeShare } from "./useTradeShare.js";

const enablePublicShareMock = vi.fn();
const refreshPublicShareMock = vi.fn();
const revokePublicShareMock = vi.fn();
const generateShareIdMock = vi.fn(() => "generated-id");

vi.mock("../lib/tradeShares.js", () => ({
  buildShareDocument: vi.fn(() => ({ ownerUid: "user-1", iso: "", uft: "" })),
  enablePublicShare: (...args) => enablePublicShareMock(...args),
  generateShareId: (...args) => generateShareIdMock(...args),
  refreshPublicShare: (...args) => refreshPublicShareMock(...args),
  revokePublicShare: (...args) => revokePublicShareMock(...args),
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
  beforeEach(() => {
    vi.clearAllMocks();
    enablePublicShareMock.mockResolvedValue(undefined);
    refreshPublicShareMock.mockResolvedValue(undefined);
    revokePublicShareMock.mockResolvedValue(undefined);
    generateShareIdMock.mockReturnValue("generated-id");
  });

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

  it("refreshes when forceMint is explicitly false and a share id is stored", async () => {
    const { result } = renderHook(() =>
      useTradeShare({ ...baseArgs, publicShareId: "existing-id" }),
    );

    await act(async () => {
      await expect(result.current.enableShare({ forceMint: false })).resolves.toBe("existing-id");
    });

    expect(refreshPublicShareMock).toHaveBeenCalledTimes(1);
    expect(enablePublicShareMock).not.toHaveBeenCalled();
  });

  it("treats enableShare options without forceMint like a normal enable", async () => {
    const { result } = renderHook(() => useTradeShare(baseArgs));

    await act(async () => {
      await expect(result.current.enableShare({})).resolves.toBe("generated-id");
    });

    expect(enablePublicShareMock).toHaveBeenCalledTimes(1);
  });

  it("mints a new public share when forceMint is set despite a stored id", async () => {
    const { result } = renderHook(() => useTradeShare({ ...baseArgs, publicShareId: "stale-id" }));

    await act(async () => {
      await expect(result.current.enableShare({ forceMint: true })).resolves.toBe("generated-id");
    });

    expect(enablePublicShareMock).toHaveBeenCalledWith(
      expect.objectContaining({ userId: "user-1", shareId: "generated-id" }),
    );
    expect(refreshPublicShareMock).not.toHaveBeenCalled();
  });

  it("refreshes an existing public share instead of minting a new id", async () => {
    refreshPublicShareMock.mockResolvedValue("existing-id");
    const { result } = renderHook(() =>
      useTradeShare({ ...baseArgs, publicShareId: "existing-id" }),
    );

    await act(async () => {
      await expect(result.current.enableShare()).resolves.toBe("existing-id");
    });

    expect(refreshPublicShareMock).toHaveBeenCalledWith(
      expect.objectContaining({ userId: "user-1", shareId: "existing-id" }),
    );
    expect(enablePublicShareMock).not.toHaveBeenCalled();
  });

  it("records enable, refresh, and revoke failures", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    const enableError = new Error("enable failed");
    enablePublicShareMock.mockRejectedValueOnce(enableError);

    const enabling = renderHook(() => useTradeShare(baseArgs));
    await act(async () => {
      await expect(enabling.result.current.enableShare()).rejects.toThrow("enable failed");
    });
    expect(enabling.result.current.error).toBe(enableError);
    enabling.unmount();

    const refreshError = new Error("refresh failed");
    refreshPublicShareMock.mockRejectedValueOnce(refreshError);
    const refreshing = renderHook(() =>
      useTradeShare({ ...baseArgs, publicShareId: "existing-id" }),
    );
    await act(async () => {
      await expect(refreshing.result.current.refreshShare()).rejects.toThrow("refresh failed");
    });
    expect(refreshing.result.current.error).toBe(refreshError);
    refreshing.unmount();

    const revokeError = new Error("revoke failed");
    revokePublicShareMock.mockRejectedValueOnce(revokeError);
    const revoking = renderHook(() => useTradeShare({ ...baseArgs, publicShareId: "existing-id" }));
    await act(async () => {
      await expect(revoking.result.current.revokeShare()).rejects.toThrow("revoke failed");
    });
    expect(revoking.result.current.error).toBe(revokeError);
    consoleError.mockRestore();
  });

  it("refreshes and revokes an existing share", async () => {
    refreshPublicShareMock.mockResolvedValue("existing-id");
    revokePublicShareMock.mockResolvedValue(undefined);
    const { result } = renderHook(() =>
      useTradeShare({ ...baseArgs, publicShareId: "existing-id" }),
    );

    await act(async () => {
      await expect(result.current.refreshShare()).resolves.toBe("existing-id");
      await expect(result.current.revokeShare()).resolves.toBeUndefined();
    });

    expect(refreshPublicShareMock).toHaveBeenCalled();
    expect(revokePublicShareMock).toHaveBeenCalledWith({
      userId: "user-1",
      shareId: "existing-id",
    });
  });

  it("ignores share actions without a user or share id", async () => {
    const missingUser = renderHook(() => useTradeShare({ ...baseArgs, userId: null }));
    await act(async () => {
      await expect(missingUser.result.current.enableShare()).resolves.toBeNull();
      await expect(missingUser.result.current.refreshShare()).resolves.toBeNull();
      await missingUser.result.current.revokeShare();
    });
    missingUser.unmount();

    const missingShare = renderHook(() => useTradeShare(baseArgs));
    await act(async () => {
      await expect(missingShare.result.current.refreshShare()).resolves.toBeNull();
      await missingShare.result.current.revokeShare();
    });
    expect(refreshPublicShareMock).not.toHaveBeenCalled();
    expect(revokePublicShareMock).not.toHaveBeenCalled();
  });
});
