import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  bumpPendingPick,
  clearPendingPicks,
  loadPendingPicks,
  mergePickQuantitiesMax,
  mergePickRows,
  navigateAfterPendingPicksApply,
  savePendingPicks,
} from "./pendingPicks.js";

describe("pendingPicks", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it("saves and loads pending picks with utm source", () => {
    expect(
      savePendingPicks(
        { "pin-cf-01": 2, "PIN-CF-02": 1 },
        { utm_source: "qr", utm_campaign: "nexus-2026" },
      ),
    ).toBe(true);

    const loaded = loadPendingPicks({ now: Date.now() });
    expect(loaded).toMatchObject({
      version: 1,
      source: { utm_source: "qr", utm_campaign: "nexus-2026" },
      quantities: { "PIN-CF-01": 2, "PIN-CF-02": 1 },
    });
    expect(typeof loaded.savedAt).toBe("number");
  });

  it("returns null and clears when older than 7 days", () => {
    savePendingPicks({ "PIN-CF-01": 1 });
    const raw = JSON.parse(window.localStorage.getItem("pendingPinPicks"));
    raw.savedAt = Date.now() - 8 * 24 * 60 * 60 * 1000;
    window.localStorage.setItem("pendingPinPicks", JSON.stringify(raw));

    expect(loadPendingPicks({ now: Date.now() })).toBeNull();
    expect(window.localStorage.getItem("pendingPinPicks")).toBeNull();
  });

  it("returns null for malformed payloads", () => {
    window.localStorage.setItem("pendingPinPicks", "{not-json");
    expect(loadPendingPicks()).toBeNull();
    expect(window.localStorage.getItem("pendingPinPicks")).toBeNull();
  });

  it("handles localStorage failures without throwing", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("quota");
    });
    expect(savePendingPicks({ "PIN-CF-01": 1 })).toBe(false);

    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(loadPendingPicks()).toBeNull();

    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(clearPendingPicks()).toBe(false);
  });

  it("clears pending picks", () => {
    savePendingPicks({ "PIN-CF-01": 1 });
    expect(clearPendingPicks()).toBe(true);
    expect(loadPendingPicks()).toBeNull();
  });

  it("rejects non-object quantities and drops invalid sku rows", () => {
    expect(savePendingPicks(null)).toBe(false);
    expect(savePendingPicks(["PIN-CF-01"])).toBe(false);
    expect(
      savePendingPicks({
        "": 1,
        "   ": 2,
        "PIN-CF-01": "2",
        "PIN-CF-02": Number.NaN,
        "PIN-CF-03": 1.9,
      }),
    ).toBe(true);
    expect(loadPendingPicks()?.quantities).toEqual({ "PIN-CF-03": 1 });
  });

  it("returns null when storage is empty or the payload version is wrong", () => {
    expect(loadPendingPicks()).toBeNull();
    window.localStorage.setItem(
      "pendingPinPicks",
      JSON.stringify({ version: 2, savedAt: Date.now() }),
    );
    expect(loadPendingPicks()).toBeNull();
    window.localStorage.setItem(
      "pendingPinPicks",
      JSON.stringify({ version: 1, savedAt: "nope", quantities: {} }),
    );
    expect(loadPendingPicks()).toBeNull();
    window.localStorage.setItem(
      "pendingPinPicks",
      JSON.stringify({ version: 1, savedAt: Date.now(), quantities: "bad" }),
    );
    expect(loadPendingPicks()).toBeNull();
  });

  it("merges quantities with max when saving again", () => {
    savePendingPicks({ "PIN-CF-01": 1 }, { flow: "quick_pins" });
    savePendingPicks({ "PIN-CF-01": 3, "PIN-CF-02": 1 }, { flow: "quick_pins" });
    expect(loadPendingPicks()?.quantities).toEqual({
      "PIN-CF-01": 3,
      "PIN-CF-02": 1,
    });
  });

  it("rejects blank sku ids when bumping pending picks", () => {
    expect(bumpPendingPick("  ")).toBe(false);
    expect(bumpPendingPick(null)).toBe(false);
  });

  it("bumps pending pick quantities for signed-out collectibles adds", () => {
    expect(
      bumpPendingPick("pin-cf-01", { flow: "collectibles_add", returnTo: "/collectibles" }),
    ).toBe(true);
    expect(bumpPendingPick("PIN-CF-01", { flow: "collectibles_add" })).toBe(true);
    expect(loadPendingPicks()?.quantities).toEqual({ "PIN-CF-01": 2 });
    expect(loadPendingPicks()?.source).toMatchObject({
      flow: "collectibles_add",
      returnTo: "/collectibles",
    });
  });

  it("rejects protocol-relative returnTo paths", () => {
    savePendingPicks(
      { "PIN-CF-01": 1 },
      { flow: "collectibles_add", returnTo: "//evil.test/path" },
    );
    expect(loadPendingPicks()?.source.returnTo).toBeUndefined();
    savePendingPicks({ "PIN-CF-01": 1 }, { flow: "collectibles_add", returnTo: "/collectibles" });
    expect(loadPendingPicks()?.source.returnTo).toBe("/collectibles");
  });

  it("defaults missing source and still loads quantities", () => {
    window.localStorage.setItem(
      "pendingPinPicks",
      JSON.stringify({
        version: 1,
        savedAt: Date.now(),
        quantities: { "PIN-CF-01": 1 },
      }),
    );
    expect(loadPendingPicks()?.source).toEqual({});
  });
});

describe("mergePickQuantitiesMax", () => {
  it("keeps the higher quantity per sku", () => {
    expect(mergePickQuantitiesMax({ "PIN-CF-01": 2 }, { "PIN-CF-01": 1, "PIN-CF-02": 3 })).toEqual({
      "PIN-CF-01": 2,
      "PIN-CF-02": 3,
    });
  });
});

describe("navigateAfterPendingPicksApply", () => {
  const navigate = vi.fn();

  beforeEach(() => {
    navigate.mockClear();
  });

  it("routes manual chasm saves back to the shortcut with saved state", () => {
    navigateAfterPendingPicksApply(
      { source: { flow: "manual_review", chasmFriends: true } },
      navigate,
    );
    expect(navigate).toHaveBeenCalledWith("/getting-started?pins=chasmfriends&saved=1", {
      replace: true,
      state: { chasmSaved: true },
    });
  });

  it("routes collectibles adds back to the saved return path", () => {
    navigateAfterPendingPicksApply(
      { source: { flow: "collectibles_add", returnTo: "/collectibles?category=pin" } },
      navigate,
    );
    expect(navigate).toHaveBeenCalledWith("/collectibles?category=pin", { replace: true });
  });

  it("routes manual review without chasm to collections onboarding", () => {
    navigateAfterPendingPicksApply({ source: { flow: "manual_review" } }, navigate);
    expect(navigate).toHaveBeenCalledWith("/collections", {
      replace: true,
      state: { onboardingComplete: true },
    });
  });

  it("defaults unknown flows to matches welcome", () => {
    navigateAfterPendingPicksApply({ source: { flow: "quick_pins" } }, navigate);
    expect(navigate).toHaveBeenCalledWith("/matches?welcome=1", { replace: true });
  });

  it("uses /collectibles when collectibles_add omits returnTo", () => {
    navigateAfterPendingPicksApply({ source: { flow: "collectibles_add" } }, navigate);
    expect(navigate).toHaveBeenCalledWith("/collectibles", { replace: true });
  });
});

describe("mergePickRows", () => {
  it("emits only SKUs where pick raises quantity", () => {
    const rows = mergePickRows({ "PIN-CF-01": 2, "PIN-CF-02": 1, "PIN-CF-03": 0, "PIN-CF-04": 1 }, [
      { skuId: "PIN-CF-01", quantity: 1 },
      { skuId: "PIN-CF-02", quantity: 3 },
      { skuId: "PIN-CF-04", quantity: 1 },
    ]);
    expect(rows).toEqual([{ skuId: "PIN-CF-01", quantity: 2 }]);
  });

  it("never lowers quantities or emits zeros", () => {
    expect(mergePickRows({ "PIN-CF-01": 0 }, [{ skuId: "PIN-CF-01", quantity: 5 }])).toEqual([]);
    expect(mergePickRows({ "PIN-CF-01": 1 }, [{ skuId: "PIN-CF-01", quantity: 4 }])).toEqual([]);
  });

  it("respects legacy prod docs where the SKU is only in the document id", () => {
    expect(
      mergePickRows({ "PIN-CF-01": 1 }, [
        { id: "PIN-CF-01", ownerUid: "collector", quantity: "3" },
      ]),
    ).toEqual([]);
  });

  it("emits no rows when Have matches owned Shredhead exactly (picked = owned)", () => {
    expect(
      mergePickRows({ "PIN-CF-01": 1 }, [{ id: "PIN-CF-01", ownerUid: "u1", quantity: 1 }]),
    ).toEqual([]);
  });

  it("treats presence-only legacy docs as already owned x1", () => {
    expect(mergePickRows({ "PIN-CF-01": 1 }, [{ id: "PIN-CF-01" }])).toEqual([]);
    expect(mergePickRows({ "PIN-CF-01": 2 }, [{ id: "PIN-CF-01" }])).toEqual([
      { skuId: "PIN-CF-01", quantity: 2 },
    ]);
  });

  it("skips blank sku keys, non-numeric picks, and unresolved existing rows", () => {
    expect(
      mergePickRows({ "": 2, "  ": 1, "PIN-CF-01": "3", "PIN-CF-02": 1 }, [
        { skuId: "", quantity: 4 },
        { quantity: 1 },
      ]),
    ).toEqual([{ skuId: "PIN-CF-02", quantity: 1 }]);
  });
});
