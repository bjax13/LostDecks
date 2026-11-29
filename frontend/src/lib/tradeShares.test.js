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
const updateUserPreferencesMock = vi.fn().mockResolvedValue(undefined);

vi.mock("firebase/firestore", () => ({
  deleteField: vi.fn(() => ({ __deleteField: true })),
  doc: vi.fn((_, id) => ({ id })),
  getDoc: (...args) => getDocMock(...args),
  serverTimestamp: vi.fn(() => ({ __serverTimestamp: true })),
  setDoc: (...args) => setDocMock(...args),
  updateDoc: vi.fn(),
}));

vi.mock("./firebase", () => ({
  db: {},
}));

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
  generateShareId,
  isShareStale,
  SHARE_DOC_VERSION,
  SHARE_STALE_MS,
} = await import("./tradeShares.js");

describe("tradeShares", () => {
  beforeEach(() => {
    getDocMock.mockReset();
    setDocMock.mockClear();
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
  });
});
