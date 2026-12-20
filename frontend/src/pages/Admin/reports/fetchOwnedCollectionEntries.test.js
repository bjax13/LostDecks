import { describe, expect, it, vi } from "vitest";

const { mockGetDocs, mockQuery, mockWhere, mockLimit, mockStartAfter, mockCollection } = vi.hoisted(
  () => ({
    mockGetDocs: vi.fn(),
    mockQuery: vi.fn((...args) => args),
    mockWhere: vi.fn((field, op, value) => ({ field, op, value })),
    mockLimit: vi.fn((n) => ({ limit: n })),
    mockStartAfter: vi.fn((doc) => ({ startAfter: doc })),
    mockCollection: vi.fn(() => "collections-ref"),
  }),
);

vi.mock("firebase/firestore", () => ({
  collection: (...args) => mockCollection(...args),
  getDocs: (...args) => mockGetDocs(...args),
  query: (...args) => mockQuery(...args),
  where: (...args) => mockWhere(...args),
  limit: (...args) => mockLimit(...args),
  startAfter: (...args) => mockStartAfter(...args),
}));

vi.mock("../../../lib/firebase", () => ({
  db: {},
}));

import { fetchAllOwnedCollectionEntries } from "./fetchOwnedCollectionEntries";

describe("fetchAllOwnedCollectionEntries", () => {
  it("pages until a short page is returned", async () => {
    const fullPage = {
      empty: false,
      size: 2,
      docs: [
        { data: () => ({ ownerUid: "a", skuId: "S1", quantity: 1 }) },
        { data: () => ({ ownerUid: "b", skuId: "S2", quantity: 2 }) },
      ],
    };
    const lastPage = {
      empty: false,
      size: 1,
      docs: [{ data: () => ({ ownerUid: "c", skuId: "S3", quantity: 1 }) }],
    };
    mockGetDocs.mockResolvedValueOnce(fullPage).mockResolvedValueOnce(lastPage);

    const entries = await fetchAllOwnedCollectionEntries(2);
    expect(entries).toHaveLength(3);
    expect(mockWhere).toHaveBeenCalledWith("quantity", ">", 0);
    expect(mockGetDocs).toHaveBeenCalledTimes(2);
  });
});
