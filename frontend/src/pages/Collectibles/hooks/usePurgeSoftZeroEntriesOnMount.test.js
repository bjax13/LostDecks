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

  it("does not purge while collection status is error", async () => {
    renderHook(() => usePurgeSoftZeroEntriesOnMount("user-1", [ZERO_ENTRY], "error"));

    await waitFor(() => {
      expect(purgeZeroQuantityEntries).not.toHaveBeenCalled();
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
