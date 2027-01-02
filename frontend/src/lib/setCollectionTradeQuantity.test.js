import { describe, expect, it, vi } from "vitest";
import { CollectionEntryChangedError } from "./collectionEntryChangedError.js";
import {
  COLLECTIONS_PATH,
  createSetCollectionTradeQuantityWrite,
  pickExplicitFromDocSnaps,
} from "./setCollectionTradeQuantity.js";

function mockDoc(id, data) {
  return {
    id,
    ref: { id },
    exists: () => true,
    data: () => data,
  };
}

function buildApi(overrides = {}) {
  const deleteField = vi.fn(() => ({ _type: "deleteField" }));
  const serverTimestamp = vi.fn(() => ({ _type: "serverTimestamp" }));
  const transaction = {
    update: vi.fn(),
    delete: vi.fn(),
    get: vi.fn(),
  };
  const runTransaction = vi.fn(async (_firestore, fn) => fn(transaction));
  const getDocs = vi.fn();
  return {
    api: {
      collection: vi.fn(() => "collectionRef"),
      query: vi.fn((...args) => args),
      where: vi.fn(),
      getDocs,
      runTransaction,
      serverTimestamp,
      deleteField,
      ...overrides,
    },
    transaction,
    getDocs,
    runTransaction,
    deleteField,
  };
}

describe("setCollectionTradeQuantity", () => {
  it("pickExplicitFromDocSnaps reads explicit values", () => {
    const docs = [mockDoc("a", { tradeQuantity: 2 })];
    expect(pickExplicitFromDocSnaps(docs)).toBe(2);
  });

  it("requires owner, document id, and sku", async () => {
    const { api } = buildApi();
    const write = createSetCollectionTradeQuantityWrite(api);
    await expect(write({}, { ownerUid: "", documentId: "x", skuId: "S" })).rejects.toThrow(
      /required/i,
    );
  });

  it("throws when owned quantity is zero", async () => {
    const { api, getDocs, transaction } = buildApi();
    const keeper = mockDoc("keeper", {
      ownerUid: "u1",
      skuId: "LT24-ELS-01-DUN",
      quantity: 0,
    });
    getDocs.mockResolvedValue({ docs: [{ ref: keeper.ref }] });
    transaction.get.mockResolvedValue(keeper);
    const write = createSetCollectionTradeQuantityWrite(api);
    await expect(
      write("db", {
        ownerUid: "u1",
        documentId: "keeper",
        skuId: "LT24-ELS-01-DUN",
        tradeQuantity: 0,
      }),
    ).rejects.toThrow(/at least one copy/i);
  });

  it("throws when the keeper document is missing", async () => {
    const { api, getDocs, transaction } = buildApi();
    getDocs.mockResolvedValueOnce({ docs: [{ ref: { id: "gone" } }] });
    transaction.get.mockResolvedValue({ exists: () => false });
    const write = createSetCollectionTradeQuantityWrite(api);
    await expect(
      write(
        {},
        { ownerUid: "u1", documentId: "keeper", skuId: "LT24-ELS-01-DUN", tradeQuantity: 1 },
      ),
    ).rejects.toThrow(/not in your collection/i);
  });

  it("throws when trade flag changed under expected snapshot", async () => {
    const { api, getDocs, transaction } = buildApi();
    const keeper = mockDoc("keeper", {
      ownerUid: "u1",
      skuId: "LT24-ELS-01-DUN",
      quantity: 2,
      tradeFlag: "uft",
    });
    getDocs.mockResolvedValue({ docs: [{ ref: keeper.ref }] });
    transaction.get.mockResolvedValue(keeper);
    const write = createSetCollectionTradeQuantityWrite(api);
    await expect(
      write("db", {
        ownerUid: "u1",
        documentId: "keeper",
        skuId: "LT24-ELS-01-DUN",
        tradeQuantity: 1,
        expected: { quantity: 2, tradeFlag: null },
      }),
    ).rejects.toBeInstanceOf(CollectionEntryChangedError);
  });

  it("throws CollectionEntryChangedError when expected snapshot mismatches", async () => {
    const { api, getDocs, transaction } = buildApi();
    const keeper = mockDoc("keeper", { ownerUid: "u1", skuId: "LT24-ELS-01-DUN", quantity: 2 });
    getDocs.mockResolvedValue({ docs: [{ ref: keeper.ref }] });
    transaction.get.mockResolvedValue(keeper);
    const write = createSetCollectionTradeQuantityWrite(api);
    await expect(
      write("db", {
        ownerUid: "u1",
        documentId: "keeper",
        skuId: "LT24-ELS-01-DUN",
        tradeQuantity: 1,
        expected: { quantity: 5 },
      }),
    ).rejects.toBeInstanceOf(CollectionEntryChangedError);
  });

  it("blocks positive trade counts on ISO without removeIso", async () => {
    const { api, getDocs, transaction } = buildApi();
    const keeper = mockDoc("keeper", {
      ownerUid: "u1",
      skuId: "LT24-ELS-01-DUN",
      quantity: 2,
      tradeFlag: "iso",
    });
    getDocs.mockResolvedValue({ docs: [{ ref: keeper.ref }] });
    transaction.get.mockResolvedValue(keeper);
    const write = createSetCollectionTradeQuantityWrite(api);
    await expect(
      write("db", {
        ownerUid: "u1",
        documentId: "keeper",
        skuId: "LT24-ELS-01-DUN",
        tradeQuantity: 1,
      }),
    ).rejects.toThrow(/remove iso/i);
  });

  it("validates trade quantity bounds", async () => {
    const { api, getDocs, transaction } = buildApi();
    const keeper = mockDoc("keeper", {
      ownerUid: "u1",
      skuId: "LT24-ELS-01-DUN",
      quantity: 2,
    });
    getDocs.mockResolvedValue({ docs: [{ ref: keeper.ref }] });
    transaction.get.mockResolvedValue(keeper);
    const write = createSetCollectionTradeQuantityWrite(api);
    await expect(
      write("db", {
        ownerUid: "u1",
        documentId: "keeper",
        skuId: "LT24-ELS-01-DUN",
        tradeQuantity: 5,
      }),
    ).rejects.toThrow(/only own/i);
  });

  it("preserves UFT from duplicate docs and consolidates rows", async () => {
    const { api, getDocs, transaction } = buildApi();
    const keeper = mockDoc("keeper", {
      ownerUid: "u1",
      skuId: "LT24-ELS-01-DUN",
      quantity: 1,
    });
    const dupe = mockDoc("dupe", {
      ownerUid: "u1",
      skuId: "LT24-ELS-01-DUN",
      quantity: 1,
      tradeFlag: "uft",
      tradeQuantity: 1,
    });
    getDocs.mockResolvedValue({
      docs: [{ ref: keeper.ref }, { ref: dupe.ref }],
    });
    transaction.get.mockImplementation(async (ref) => (ref.id === "keeper" ? keeper : dupe));
    const write = createSetCollectionTradeQuantityWrite(api);
    const result = await write("db", {
      ownerUid: "u1",
      documentId: "keeper",
      skuId: "LT24-ELS-01-DUN",
      tradeQuantity: 1,
    });
    expect(result.quantity).toBe(2);
    expect(transaction.update).toHaveBeenCalledWith(
      keeper.ref,
      expect.objectContaining({ tradeFlag: "uft", tradeQuantity: 1, quantity: 2 }),
    );
    expect(transaction.delete).toHaveBeenCalledWith(dupe.ref);
  });

  it("wraps permission-denied into a clearer message", async () => {
    const { api, getDocs, runTransaction } = buildApi();
    getDocs.mockResolvedValueOnce({ docs: [{ ref: { id: "keeper" } }] });
    runTransaction.mockRejectedValueOnce({ code: "permission-denied" });
    const write = createSetCollectionTradeQuantityWrite(api);
    await expect(
      write("db", {
        ownerUid: "u1",
        documentId: "keeper",
        skuId: "LT24-ELS-01-DUN",
        tradeQuantity: 1,
      }),
    ).rejects.toThrow(/no longer in your collection/i);
  });

  it("retries once when duplicate rows remain after commit", async () => {
    const { api, getDocs, transaction } = buildApi();
    const keeper = mockDoc("keeper", {
      ownerUid: "u1",
      skuId: "LT24-ELS-01-DUN",
      quantity: 2,
    });
    const stray = mockDoc("stray", {
      ownerUid: "u1",
      skuId: "LT24-ELS-01-DUN",
      quantity: 1,
    });
    getDocs
      .mockResolvedValueOnce({ docs: [{ ref: keeper.ref }] })
      .mockResolvedValueOnce({ docs: [{ ref: keeper.ref }, { ref: stray.ref }] })
      .mockResolvedValueOnce({ docs: [{ ref: keeper.ref }] });
    transaction.get.mockImplementation(async (ref) => (ref.id === "stray" ? stray : keeper));
    const write = createSetCollectionTradeQuantityWrite(api);
    await write("db", {
      ownerUid: "u1",
      documentId: "keeper",
      skuId: "LT24-ELS-01-DUN",
      tradeQuantity: 1,
    });
    expect(api.runTransaction).toHaveBeenCalledTimes(2);
  });

  it("exports collections path for callers", () => {
    expect(COLLECTIONS_PATH).toBe("collections");
  });

  it("resets explicit trade quantity and keeps merged flags", async () => {
    const { api, getDocs, transaction, deleteField } = buildApi();
    const keeper = mockDoc("keeper", {
      ownerUid: "u1",
      skuId: "LT24-ELS-01-DUN",
      quantity: 2,
      tradeFlag: "uft",
      tradeQuantity: 1,
    });
    getDocs.mockResolvedValue({ docs: [{ ref: keeper.ref }] });
    transaction.get.mockResolvedValue(keeper);
    const write = createSetCollectionTradeQuantityWrite(api);
    await write("db", {
      ownerUid: "u1",
      documentId: "keeper",
      skuId: "LT24-ELS-01-DUN",
      reset: true,
    });
    expect(deleteField).toHaveBeenCalled();
    expect(transaction.update).toHaveBeenCalledWith(
      keeper.ref,
      expect.objectContaining({ tradeFlag: "uft" }),
    );
  });

  it("clears ISO when removeIso is set with a positive count", async () => {
    const { api, getDocs, transaction } = buildApi();
    const keeper = mockDoc("keeper", {
      ownerUid: "u1",
      skuId: "LT24-ELS-01-DUN",
      quantity: 2,
      tradeFlag: "iso",
    });
    getDocs.mockResolvedValue({ docs: [{ ref: keeper.ref }] });
    transaction.get.mockResolvedValue(keeper);
    const write = createSetCollectionTradeQuantityWrite(api);
    await write("db", {
      ownerUid: "u1",
      documentId: "keeper",
      skuId: "LT24-ELS-01-DUN",
      tradeQuantity: 1,
      removeIso: true,
    });
    expect(transaction.update).toHaveBeenCalledWith(
      keeper.ref,
      expect.objectContaining({ tradeQuantity: 1 }),
    );
  });

  it("throws when automatic mode was expected but explicit count exists", async () => {
    const { api, getDocs, transaction } = buildApi();
    const keeper = mockDoc("keeper", {
      ownerUid: "u1",
      skuId: "LT24-ELS-01-DUN",
      quantity: 2,
      tradeQuantity: 1,
    });
    getDocs.mockResolvedValue({ docs: [{ ref: keeper.ref }] });
    transaction.get.mockResolvedValue(keeper);
    const write = createSetCollectionTradeQuantityWrite(api);
    await expect(
      write("db", {
        ownerUid: "u1",
        documentId: "keeper",
        skuId: "LT24-ELS-01-DUN",
        tradeQuantity: 1,
        expected: { quantity: 2, hasExplicitTradeQuantity: false },
      }),
    ).rejects.toBeInstanceOf(CollectionEntryChangedError);
  });

  it("throws when explicit trade quantity no longer matches expected", async () => {
    const { api, getDocs, transaction } = buildApi();
    const keeper = mockDoc("keeper", {
      ownerUid: "u1",
      skuId: "LT24-ELS-01-DUN",
      quantity: 2,
      tradeQuantity: 1,
    });
    getDocs.mockResolvedValue({ docs: [{ ref: keeper.ref }] });
    transaction.get.mockResolvedValue(keeper);
    const write = createSetCollectionTradeQuantityWrite(api);
    await expect(
      write("db", {
        ownerUid: "u1",
        documentId: "keeper",
        skuId: "LT24-ELS-01-DUN",
        tradeQuantity: 2,
        expected: {
          quantity: 2,
          hasExplicitTradeQuantity: true,
          explicitTradeQuantity: 2,
        },
      }),
    ).rejects.toBeInstanceOf(CollectionEntryChangedError);
  });

  it("rejects out-of-range trade quantity values", async () => {
    const { api, getDocs, transaction } = buildApi();
    const keeper = mockDoc("keeper", {
      ownerUid: "u1",
      skuId: "LT24-ELS-01-DUN",
      quantity: 2,
    });
    getDocs.mockResolvedValue({ docs: [{ ref: keeper.ref }] });
    transaction.get.mockResolvedValue(keeper);
    const write = createSetCollectionTradeQuantityWrite(api);
    await expect(
      write("db", {
        ownerUid: "u1",
        documentId: "keeper",
        skuId: "LT24-ELS-01-DUN",
        tradeQuantity: 1000,
      }),
    ).rejects.toThrow(/between 0 and 999/i);
  });

  it("rejects non-numeric trade quantity values", async () => {
    const { api, getDocs, transaction } = buildApi();
    const keeper = mockDoc("keeper", {
      ownerUid: "u1",
      skuId: "LT24-ELS-01-DUN",
      quantity: 2,
    });
    getDocs.mockResolvedValue({ docs: [{ ref: keeper.ref }] });
    transaction.get.mockResolvedValue(keeper);
    const write = createSetCollectionTradeQuantityWrite(api);
    await expect(
      write("db", {
        ownerUid: "u1",
        documentId: "keeper",
        skuId: "LT24-ELS-01-DUN",
        tradeQuantity: Number.NaN,
      }),
    ).rejects.toThrow(/whole number/i);
  });
});
