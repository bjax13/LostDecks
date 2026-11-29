import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { usePurgeSoftZeroEntriesOnMount } from "./usePurgeSoftZeroEntriesOnMount.js";

const purgeZeroQuantityEntries = vi.fn();

vi.mock("./useCollectionQuantityMutations.js", () => ({
  useCollectionQuantityMutations: () => ({ purgeZeroQuantityEntries }),
}));

const ZERO_ENTRY = {
  id: "doc-1",
  skuId: "LT24-ELS-01-DUN",
  quantity: 0,
  tradeFlag: null,
};

describe("usePurgeSoftZeroEntriesOnMount", () => {
  beforeEach(() => {
    purgeZeroQuantityEntries.mockReset();
    purgeZeroQuantityEntries.mockResolvedValue({ deleted: 1 });
  });

  it("does not purge while status is loading", async () => {
    renderHook(() => usePurgeSoftZeroEntriesOnMount("user-1", [ZERO_ENTRY], "loading"));

    await waitFor(() => {
      expect(purgeZeroQuantityEntries).not.toHaveBeenCalled();
    });
  });

  it("does not purge while status is idle", async () => {
    renderHook(() => usePurgeSoftZeroEntriesOnMount("user-1", [ZERO_ENTRY], "idle"));

    await waitFor(() => {
      expect(purgeZeroQuantityEntries).not.toHaveBeenCalled();
    });
  });

  it("does not purge while collection status is error", async () => {
    renderHook(() => usePurgeSoftZeroEntriesOnMount("user-1", [ZERO_ENTRY], "error"));

    await waitFor(() => {
      expect(purgeZeroQuantityEntries).not.toHaveBeenCalled();
    });
  });

  it("purges once when status is ready", async () => {
    renderHook(() => usePurgeSoftZeroEntriesOnMount("user-1", [ZERO_ENTRY], "ready"));

    await waitFor(() => {
      expect(purgeZeroQuantityEntries).toHaveBeenCalledTimes(1);
    });
  });

  it("purges once after late sign-in reaches ready", async () => {
    const { rerender } = renderHook(
      ({ status }) => usePurgeSoftZeroEntriesOnMount("user-1", [ZERO_ENTRY], status),
      { initialProps: { status: "idle" } },
    );

    await waitFor(() => {
      expect(purgeZeroQuantityEntries).not.toHaveBeenCalled();
    });

    rerender({ status: "loading" });
    await waitFor(() => {
      expect(purgeZeroQuantityEntries).not.toHaveBeenCalled();
    });

    rerender({ status: "ready" });

    await waitFor(() => {
      expect(purgeZeroQuantityEntries).toHaveBeenCalledTimes(1);
    });
  });

  it("purges once after error then ready", async () => {
    const { rerender } = renderHook(
      ({ status }) => usePurgeSoftZeroEntriesOnMount("user-1", [ZERO_ENTRY], status),
      { initialProps: { status: "error" } },
    );

    await waitFor(() => {
      expect(purgeZeroQuantityEntries).not.toHaveBeenCalled();
    });

    rerender({ status: "ready" });

    await waitFor(() => {
      expect(purgeZeroQuantityEntries).toHaveBeenCalledTimes(1);
    });

    rerender({ status: "ready" });

    await waitFor(() => {
      expect(purgeZeroQuantityEntries).toHaveBeenCalledTimes(1);
    });
  });
});
