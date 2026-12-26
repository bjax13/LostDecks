import { beforeEach, describe, expect, it, vi } from "vitest";
import * as isoUftPost from "../pages/Collection/utils/isoUftPost.js";
import {
  encodeIsoSkuList,
  isValidShareIsoField,
  parseIsoSkuField,
  parseUftSkuField,
} from "./shareListEncoding.js";
import { DEFAULT_MATCH_KEEP_BY_LANE } from "./userPreferences.js";

const getDocMock = vi.fn();
const setDocMock = vi.fn().mockResolvedValue(undefined);
const updateDocMock = vi.fn().mockResolvedValue(undefined);
const updateUserPreferencesMock = vi.fn().mockResolvedValue(undefined);
const firebaseState = vi.hoisted(() => ({ db: {} }));

vi.mock("firebase/firestore", () => ({
  deleteField: vi.fn(() => ({ __deleteField: true })),
  doc: vi.fn((_, id) => ({ id })),
  getDoc: (...args) => getDocMock(...args),
  serverTimestamp: vi.fn(() => ({ __serverTimestamp: true })),
  setDoc: (...args) => setDocMock(...args),
  updateDoc: (...args) => updateDocMock(...args),
}));

vi.mock("./firebase", () => firebaseState);

vi.mock("./userPreferences.js", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    updateUserPreferences: (...args) => updateUserPreferencesMock(...args),
  };
});

const {
  buildShareDocument,
  buildShareRevokeTombstone,
  enablePublicShare,
  fetchShareSnapshot,
  formatShareUpdatedAt,
  generateShareId,
  isShareStale,
  refreshPublicShare,
  revokePublicShare,
  SHARE_DOC_VERSION,
  SHARE_STALE_MS,
} = await import("./tradeShares.js");

describe("tradeShares", () => {
  beforeEach(() => {
    firebaseState.db = {};
    getDocMock.mockReset();
    setDocMock.mockClear();
    updateDocMock.mockReset();
    updateDocMock.mockResolvedValue(undefined);
    updateUserPreferencesMock.mockReset();
    updateUserPreferencesMock.mockResolvedValue(undefined);
  });

  it("fetchShareSnapshot returns null when Firestore denies read", async () => {
    const denied = new Error("Missing or insufficient permissions.");
    denied.code = "permission-denied";
    getDocMock.mockRejectedValueOnce(denied);

    await expect(fetchShareSnapshot("revoked-id")).resolves.toBeNull();
  });

  it("fetchShareSnapshot rethrows non-permission errors", async () => {
    getDocMock.mockRejectedValueOnce(new Error("network down"));

    await expect(fetchShareSnapshot("share-id")).rejects.toThrow("network down");
  });

  it("enablePublicShare writes the share doc before saving publicShareId", async () => {
    const callOrder = [];
    setDocMock.mockImplementation(() => {
      callOrder.push("setDoc");
      return Promise.resolve();
    });
    updateUserPreferencesMock.mockImplementation(() => {
      callOrder.push("updateUserPreferences");
      return Promise.resolve();
    });

    await enablePublicShare({
      userId: "user-1",
      shareId: "abc123",
      payload: { ownerUid: "user-1", iso: "", uft: "" },
    });

    expect(callOrder).toEqual(["setDoc", "updateUserPreferences"]);
  });

  it("logs shareId when rollback tombstone fails", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    setDocMock.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error("rollback failed"));
    updateUserPreferencesMock.mockRejectedValueOnce(new Error("prefs write failed"));

    await expect(
      enablePublicShare({
        userId: "user-1",
        shareId: "abc123",
        payload: { ownerUid: "user-1", iso: "", uft: "" },
      }),
    ).rejects.toThrow("prefs write failed");

    expect(consoleError).toHaveBeenCalledWith(
      "Failed to tombstone share after prefs update failed",
      expect.objectContaining({ shareId: "abc123", error: expect.any(Error) }),
    );
    consoleError.mockRestore();
  });

  it("rolls back the share doc when prefs update fails", async () => {
    updateUserPreferencesMock.mockRejectedValueOnce(new Error("prefs write failed"));

    await expect(
      enablePublicShare({
        userId: "user-1",
        shareId: "abc123",
        payload: { ownerUid: "user-1", iso: "", uft: "" },
      }),
    ).rejects.toThrow("prefs write failed");

    expect(setDocMock).toHaveBeenCalledTimes(2);
    expect(setDocMock.mock.calls[1][1]).toEqual(buildShareRevokeTombstone("user-1"));
    expect(updateUserPreferencesMock).toHaveBeenCalledWith("user-1", { publicShareId: "abc123" });
  });

  it("buildShareRevokeTombstone matches the fields rules allow on /shares", () => {
    const tombstone = buildShareRevokeTombstone("user-1");
    expect(Object.keys(tombstone).sort()).toEqual(
      ["ownerUid", "revokedAt", "updatedAt", "version"].sort(),
    );
    expect(tombstone.ownerUid).toBe("user-1");
    expect(tombstone.version).toBe(SHARE_DOC_VERSION);
  });

  it("generateShareId returns URL-safe ids of the requested length", () => {
    const id = generateShareId(12);
    expect(id.length).toBe(12);
    expect(id).toMatch(/^[0-9A-Za-z]+$/);
  });

  it("buildShareDocument stores comma-separated iso and uft strings", () => {
    vi.spyOn(isoUftPost, "buildIsoUftSkuLists").mockReturnValue({
      iso: ["LT24-ELS-01-DUN", "LT24-LOP-02-FOIL"],
      uft: [{ skuId: "LT24-LOP-02-FOIL", quantity: 2 }],
      skippedEntries: [],
    });
    const doc = buildShareDocument({
      ownerUid: "user-123",
      displayName: " Pat ",
      entries: [],
      matchKeep: DEFAULT_MATCH_KEEP_BY_LANE,
      discordHandle: "  gimpy_12 ",
    });

    expect(doc.displayName).toBe("Pat");
    expect(doc.ownerUid).toBe("user-123");
    expect(doc.version).toBe(SHARE_DOC_VERSION);
    expect(doc.iso).toBe(encodeIsoSkuList(["LT24-ELS-01-DUN", "LT24-LOP-02-FOIL"]));
    expect(doc.uft).toBe("LT24-LOP-02-FOIL:2");
    expect(isValidShareIsoField(doc.iso)).toBe(true);
    expect(parseIsoSkuField(doc.iso).length).toBe(2);
    expect(parseUftSkuField(doc.uft).length).toBe(1);
    expect(doc.discordHandle).toBe("gimpy_12");
    expect(doc).not.toHaveProperty("email");
    vi.restoreAllMocks();
  });

  it("isShareStale is true after 30 days", () => {
    const now = Date.now();
    const staleDate = new Date(now - SHARE_STALE_MS - 1);
    expect(isShareStale(staleDate, now)).toBe(true);
    expect(isShareStale(new Date(now - 1_000), now)).toBe(false);
    expect(isShareStale(null, now)).toBe(false);
    expect(isShareStale({ toDate: () => new Date(Number.NaN) }, now)).toBe(false);
    expect(isShareStale({ toDate: () => staleDate }, now)).toBe(true);
  });

  it("skips biased random bytes when generating a share id", () => {
    const spy = vi.spyOn(crypto, "getRandomValues").mockImplementation((bytes) => {
      bytes.fill(255);
      return bytes;
    });
    let calls = 0;
    spy.mockImplementation((bytes) => {
      calls += 1;
      if (calls === 1) {
        bytes.fill(255);
      } else {
        bytes.set(Uint8Array.from({ length: bytes.length }, (_, index) => index));
      }
      return bytes;
    });
    const id = generateShareId(9);
    expect(id).toHaveLength(9);
    expect(calls).toBeGreaterThan(1);
    spy.mockRestore();
  });

  it("buildShareDocument defaults a missing display name and stores region", () => {
    vi.spyOn(isoUftPost, "buildIsoUftSkuLists").mockReturnValue({
      iso: [],
      uft: [],
      skippedEntries: [],
    });
    const doc = buildShareDocument({
      ownerUid: "user-123",
      displayName: 12,
      region: "  CO  ",
    });
    expect(doc.displayName).toBe("Collector");
    expect(doc.region).toBe("CO");
    expect(doc).not.toHaveProperty("discordHandle");
    vi.restoreAllMocks();
  });

  it("fetchShareSnapshot returns null for a missing id, missing doc, or revoked share", async () => {
    await expect(fetchShareSnapshot("")).resolves.toBeNull();
    getDocMock.mockResolvedValueOnce({ exists: () => false });
    await expect(fetchShareSnapshot("gone")).resolves.toBeNull();
    getDocMock.mockResolvedValueOnce({
      exists: () => true,
      id: "revoked",
      data: () => ({ revokedAt: {} }),
    });
    await expect(fetchShareSnapshot("revoked")).resolves.toBeNull();
    getDocMock.mockResolvedValueOnce({
      exists: () => true,
      id: "live",
      data: () => ({ ownerUid: "user-1" }),
    });
    await expect(fetchShareSnapshot("live")).resolves.toEqual({ id: "live", ownerUid: "user-1" });
  });

  it("fetchShareSnapshot and share writes fail closed when Firestore is missing", async () => {
    firebaseState.db = null;
    await expect(fetchShareSnapshot("live")).resolves.toBeNull();
    await expect(
      enablePublicShare({ userId: "user-1", shareId: "abc", payload: {} }),
    ).rejects.toThrow("Firestore or user is not configured.");
    await expect(
      refreshPublicShare({ userId: "user-1", shareId: "abc", payload: {} }),
    ).rejects.toThrow("Firestore or user is not configured.");
    await expect(revokePublicShare({ userId: "user-1", shareId: "abc" })).rejects.toThrow(
      "Firestore or user is not configured.",
    );
  });

  it("refreshPublicShare updates the share document", async () => {
    await refreshPublicShare({
      userId: "user-1",
      shareId: "abc123",
      payload: { ownerUid: "user-1", iso: "x", uft: "y" },
    });
    expect(updateDocMock).toHaveBeenCalledWith(
      { id: "shares" },
      expect.objectContaining({ iso: "x", uft: "y" }),
    );
  });

  it("revokePublicShare tombstones the share and clears publicShareId", async () => {
    await revokePublicShare({ userId: "user-1", shareId: "abc123" });
    expect(setDocMock).toHaveBeenCalledWith({ id: "shares" }, buildShareRevokeTombstone("user-1"));
    expect(updateUserPreferencesMock).toHaveBeenCalledWith("user-1", {
      publicShareId: { __deleteField: true },
    });
  });

  it("formatShareUpdatedAt formats Date and Firestore timestamps", () => {
    expect(formatShareUpdatedAt(null)).toBeNull();
    expect(formatShareUpdatedAt("nope")).toBeNull();
    expect(formatShareUpdatedAt(new Date(Number.NaN))).toBeNull();
    const date = new Date("2026-01-02T03:04:05.000Z");
    expect(formatShareUpdatedAt(date)).toBe(date.toISOString());
    const formatter = Object.assign(() => {}, { format: () => "Jan 2" });
    expect(formatShareUpdatedAt({ toDate: () => date }, formatter)).toBe("Jan 2");
  });
});
