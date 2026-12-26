import { beforeEach, describe, expect, it, vi } from "vitest";

const getDocMock = vi.fn();
const setDocMock = vi.fn();
const updateDocMock = vi.fn();
const firebaseState = vi.hoisted(() => ({ db: {} }));

vi.mock("firebase/firestore", () => ({
  deleteField: vi.fn(() => ({ __deleteField: true })),
  doc: vi.fn((...parts) => ({ parts })),
  getDoc: (...args) => getDocMock(...args),
  setDoc: (...args) => setDocMock(...args),
  updateDoc: (...args) => updateDocMock(...args),
}));

vi.mock("../../../lib/firebase", () => firebaseState);

const {
  excludeUidFromIsoReport,
  fetchIsoReportExcludedUids,
  parseIsoReportExcludedUids,
  unexcludeUidFromIsoReport,
} = await import("./adminReportsConfig.js");

describe("adminReportsConfig", () => {
  beforeEach(() => {
    firebaseState.db = {};
    getDocMock.mockReset();
    setDocMock.mockReset();
    updateDocMock.mockReset();
    setDocMock.mockResolvedValue(undefined);
    updateDocMock.mockResolvedValue(undefined);
  });

  it("parses array and map exclusion lists", () => {
    expect(parseIsoReportExcludedUids([" a ", "", 3, "b"])).toEqual([" a ", "b"]);
    expect(parseIsoReportExcludedUids({ a: true, "": true, "  ": true })).toEqual(["a"]);
    expect(parseIsoReportExcludedUids(null)).toEqual([]);
  });

  it("rejects a blank uid when excluding or unexcluding", async () => {
    await expect(excludeUidFromIsoReport("  ")).rejects.toThrow(
      "A valid collector uid is required.",
    );
    await expect(unexcludeUidFromIsoReport(12)).rejects.toThrow(
      "A valid collector uid is required.",
    );
  });

  it("writes exclusion fields and reads them back", async () => {
    await excludeUidFromIsoReport("  uid-1 ");
    expect(setDocMock).toHaveBeenCalledWith(
      expect.anything(),
      { isoReportExcludedUids: { "uid-1": true } },
      { merge: true },
    );

    getDocMock.mockResolvedValue({ data: () => ({ isoReportExcludedUids: ["uid-1"] }) });
    await expect(fetchIsoReportExcludedUids()).resolves.toEqual(["uid-1"]);

    await unexcludeUidFromIsoReport(" uid-1 ");
    expect(updateDocMock).toHaveBeenCalledWith(expect.anything(), {
      "isoReportExcludedUids.uid-1": { __deleteField: true },
    });
  });

  it("returns an empty exclusion list when Firestore is missing", async () => {
    firebaseState.db = null;
    await expect(fetchIsoReportExcludedUids()).resolves.toEqual([]);
    await expect(excludeUidFromIsoReport("uid-1")).rejects.toThrow(
      "A valid collector uid is required.",
    );
  });
});
