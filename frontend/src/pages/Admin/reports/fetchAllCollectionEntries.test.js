import { beforeEach, describe, expect, it, vi } from "vitest";
import { fetchAllCollectionEntries } from "./fetchAllCollectionEntries";

const getDocs = vi.hoisted(() => vi.fn());
const dbState = vi.hoisted(() => ({ db: {} }));

vi.mock("firebase/firestore", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    collection: vi.fn(() => "collections-ref"),
    query: vi.fn((...args) => args),
    limit: vi.fn((size) => ({ limit: size })),
    startAfter: vi.fn((cursor) => ({ startAfter: cursor })),
    getDocs: (...args) => getDocs(...args),
  };
});

vi.mock("../../../lib/firebase", () => dbState);

function makeSnapshot(docs) {
  return {
    empty: docs.length === 0,
    size: docs.length,
    docs: docs.map((data, index) => ({
      data: () => data,
      id: data.__id ?? `doc-${index}`,
    })),
  };
}

describe("fetchAllCollectionEntries", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    dbState.db = {};
  });

  it("returns an empty list when Firebase is not configured", async () => {
    dbState.db = null;
    await expect(fetchAllCollectionEntries()).resolves.toEqual([]);
    expect(getDocs).not.toHaveBeenCalled();
  });

  it("paginates until a page returns fewer than pageSize documents", async () => {
    const pageOne = Array.from({ length: 500 }, (_, index) => ({
      ownerUid: `u-${index}`,
      skuId: "LT24-ELS-01-DUN",
    }));
    const pageTwo = [{ ownerUid: "u-last", skuId: "LT24-ELS-02-DUN" }];

    getDocs
      .mockResolvedValueOnce(makeSnapshot(pageOne))
      .mockResolvedValueOnce(makeSnapshot(pageTwo));

    const entries = await fetchAllCollectionEntries(500);
    expect(entries).toHaveLength(501);
    expect(entries[0].id).toBeTruthy();
    expect(getDocs).toHaveBeenCalledTimes(2);
  });
});
