import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  applyBulkCollectionUpdate,
  collectionEntryDocId,
  createCollectionTemplateCsv,
  createStoryDeckCollectionCsv,
  findCsvTradeQuantityIsoConflicts,
  groupCollectionEntriesBySku,
  isPinSkuId,
  parseBulkCollectionCsv,
  parseTradeQuantityCsvCell,
  resolveBulkCollectionRowSkuId,
} from "./bulkImport.js";

const mockBatchDelete = vi.fn();
const mockBatchSet = vi.fn();
const mockBatchCommit = vi.fn().mockResolvedValue(undefined);

vi.mock("firebase/firestore", () => ({
  collection: () => ({}),
  doc: (_, id) => ({ id: id ?? "new-doc" }),
  deleteField: () => ({ _type: "deleteField" }),
  serverTimestamp: () => ({}),
  writeBatch: () => ({
    delete: mockBatchDelete,
    set: mockBatchSet,
    commit: mockBatchCommit,
  }),
}));

vi.mock("../../../lib/firebase", () => ({
  db: {},
}));

const collectiblesState = vi.hoisted(() => ({
  skus: [
    { skuId: "LT24-ELS-01-DUN", cardId: "LT24-ELS-01", finish: "DUN" },
    { skuId: "LT24-ELS-01-FOIL", cardId: "LT24-ELS-01", finish: "FOIL" },
    { skuId: "PIN-CF-01", cardId: "PIN-CF-01", finish: null },
    { skuId: "PIN-CF-02", cardId: "PIN-CF-02", finish: null },
  ],
  records: {
    "LT24-ELS-01-DUN": {
      skuId: "LT24-ELS-01-DUN",
      cardId: "LT24-ELS-01",
      finish: "DUN",
      card: { collectibleType: "card", category: "story" },
    },
    "LT24-ELS-01-FOIL": {
      skuId: "LT24-ELS-01-FOIL",
      cardId: "LT24-ELS-01",
      finish: "FOIL",
      card: { collectibleType: "card", category: "story" },
    },
    "PIN-CF-01": {
      skuId: "PIN-CF-01",
      cardId: "PIN-CF-01",
      finish: null,
      card: { collectibleType: "pin", category: "pin" },
    },
    "PIN-CF-02": {
      skuId: "PIN-CF-02",
      cardId: "PIN-CF-02",
      finish: null,
      card: { collectibleType: "pin", category: "pin" },
    },
  },
}));

vi.mock("../../../data/collectibles", () => ({
  get datasetSkus() {
    return collectiblesState.skus;
  },
  getSkuRecord: (skuId) => collectiblesState.records[skuId] ?? null,
  isRetiredPinId: (skuId) => skuId === "PIN-CPS4-03",
  toSkuId: (cardId, finish) => `${cardId}-${finish}`,
}));

describe("bulkImport (unit)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockBatchCommit.mockResolvedValue(undefined);
  });

  describe("resolveBulkCollectionRowSkuId", () => {
    it("returns null when the row has no sku or card pair", () => {
      expect(resolveBulkCollectionRowSkuId({ quantity: "1" })).toBeNull();
      expect(resolveBulkCollectionRowSkuId({ cardId: "LT24-ELS-01", quantity: "1" })).toBeNull();
    });
  });

  describe("parseBulkCollectionCsv", () => {
    it("maps header aliases and normalizes row values", () => {
      const csv = "sku,qty\nLT24-ELS-01-DUN,3";
      const rows = parseBulkCollectionCsv(csv);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        skuId: "LT24-ELS-01-DUN",
        quantity: "3",
        __lineNumber: 2,
      });
    });

    it("strips a UTF-8 BOM and ignores blank lines", () => {
      const csv = "\uFEFFskuId,quantity\nLT24-ELS-01-DUN,1\n\n";
      expect(parseBulkCollectionCsv(csv)).toHaveLength(1);
    });

    it("returns an empty array for empty input", () => {
      expect(parseBulkCollectionCsv("")).toEqual([]);
    });

    it("parses quoted fields, escaped quotes, and CRLF line endings", () => {
      const csv = 'skuId,notes\r\nLT24-ELS-01-DUN,"say ""hi"", please"\r\n';
      expect(parseBulkCollectionCsv(csv)[0]).toMatchObject({
        skuId: "LT24-ELS-01-DUN",
        notes: 'say "hi", please',
      });
    });

    it("maps for-trade quantity header aliases", () => {
      const csv = "skuId,quantity,for_trade\nLT24-ELS-01-DUN,2,1";
      expect(parseBulkCollectionCsv(csv)[0]).toMatchObject({
        skuId: "LT24-ELS-01-DUN",
        quantity: "2",
        tradeQuantity: "1",
      });
    });

    it("returns no rows for non-string input and skips empty headers", () => {
      expect(parseBulkCollectionCsv(null)).toEqual([]);
      const rows = parseBulkCollectionCsv(",quantity\n,3");
      expect(rows[0].quantity).toBe("3");
    });
  });

  describe("pin helpers and grouping", () => {
    it("detects pin SKUs", () => {
      expect(isPinSkuId("PIN-CF-01")).toBe(true);
      expect(isPinSkuId("LT24-ELS-01-DUN")).toBe(false);
      expect(isPinSkuId("")).toBe(false);
      expect(isPinSkuId("UNKNOWN")).toBe(false);
    });

    it("skips unresolvable rows when grouping", () => {
      const grouped = groupCollectionEntriesBySku([{ quantity: 2 }, null]);
      expect(grouped.size).toBe(0);
    });

    it("groups and sums duplicate collection docs by skuId", () => {
      const grouped = groupCollectionEntriesBySku([
        { id: "a", skuId: "LT24-ELS-01-DUN", quantity: 1 },
        { id: "b", skuId: "lt24-els-01-dun", quantity: 2 },
        { id: "c", skuId: "LT24-ELS-01-FOIL", quantity: 1 },
      ]);
      expect(grouped.get("LT24-ELS-01-DUN").quantity).toBe(3);
      expect(grouped.get("LT24-ELS-01-DUN").docs).toHaveLength(2);
      expect(grouped.get("LT24-ELS-01-FOIL").quantity).toBe(1);
    });

    it("groups legacy rows whose catalog sku is only in the Firestore doc id", () => {
      const grouped = groupCollectionEntriesBySku([{ id: "PIN-CF-01", copies: 1 }]);
      expect(grouped.get("PIN-CF-01").quantity).toBe(1);
    });

    it("parses string quantities when grouping by sku", () => {
      const grouped = groupCollectionEntriesBySku([{ id: "PIN-CF-01", quantity: "2" }]);
      expect(grouped.get("PIN-CF-01").quantity).toBe(2);
    });
  });

  describe("createStoryDeckCollectionCsv", () => {
    it("exports all 0s without pins", () => {
      const csv = createStoryDeckCollectionCsv({ mode: "zeros" });
      expect(csv.split("\n")[0]).toBe("skuId,quantity,notes,tradeQuantity");
      expect(csv).toContain("LT24-ELS-01-DUN,0,");
      expect(csv).toContain("LT24-ELS-01-FOIL,0,");
      expect(csv).not.toContain("PIN-CF-01");
    });

    it("exports all 1s without pins", () => {
      const csv = createStoryDeckCollectionCsv({ mode: "ones" });
      expect(csv).toContain("LT24-ELS-01-DUN,1,");
      expect(csv).toContain("LT24-ELS-01-FOIL,1,");
      expect(csv).not.toContain("PIN-CF-01");
    });

    it("exports current aggregated quantities without pins", () => {
      const csv = createStoryDeckCollectionCsv({
        mode: "current",
        entries: [
          { id: "a", skuId: "LT24-ELS-01-DUN", quantity: 1 },
          { id: "b", skuId: "LT24-ELS-01-DUN", quantity: 2 },
          { id: "pin", skuId: "PIN-CF-01", quantity: 9 },
        ],
      });
      expect(csv).toContain("LT24-ELS-01-DUN,3,,");
      expect(csv).toContain("LT24-ELS-01-FOIL,0,,");
      expect(csv).not.toContain("PIN-CF-01");
    });

    it("exports explicit tradeQuantity for current mode", () => {
      const csv = createStoryDeckCollectionCsv({
        mode: "current",
        entries: [{ id: "a", skuId: "LT24-ELS-01-DUN", quantity: 2, tradeQuantity: 0 }],
      });
      expect(csv).toContain("LT24-ELS-01-DUN,2,,0");
    });

    it("keeps createCollectionTemplateCsv as all-1s Story Deck export", () => {
      expect(createCollectionTemplateCsv()).toBe(createStoryDeckCollectionCsv({ mode: "ones" }));
    });

    it("throws for an unknown CSV mode", () => {
      expect(() => createStoryDeckCollectionCsv({ mode: "maybe" })).toThrow(
        "Unknown Story Deck CSV mode: maybe",
      );
    });
  });

  describe("applyBulkCollectionUpdate", () => {
    it("throws when ownerUid is missing", async () => {
      await expect(applyBulkCollectionUpdate({ rows: [], existingEntries: [] })).rejects.toThrow(
        "You need to be signed in to update your collection.",
      );
    });

    it("returns issues when skuId and cardId+finish are missing", async () => {
      const result = await applyBulkCollectionUpdate({
        ownerUid: "u1",
        rows: [{ __lineNumber: 2, quantity: "1" }],
        existingEntries: [],
      });
      expect(result.issues).toContainEqual({
        line: 2,
        message: "Missing skuId, or cardId+finish.",
      });
      expect(result.created).toBe(0);
    });

    it("rejects a retired pin even when a sku record exists", async () => {
      collectiblesState.records["PIN-CPS4-03"] = {
        skuId: "PIN-CPS4-03",
        cardId: "PIN-CPS4-03",
        finish: null,
        card: { collectibleType: "pin", category: "pin" },
      };
      const result = await applyBulkCollectionUpdate({
        ownerUid: "u1",
        rows: [{ __lineNumber: 2, skuId: "PIN-CPS4-03", quantity: "1" }],
        existingEntries: [],
        allowPins: true,
      });
      expect(result.issues).toContainEqual({
        line: 2,
        message: 'SKU "PIN-CPS4-03" not found in catalog.',
      });
      expect(result.created).toBe(0);
      expect(mockBatchCommit).not.toHaveBeenCalled();
    });

    it("returns issues when SKU not in catalog", async () => {
      const result = await applyBulkCollectionUpdate({
        ownerUid: "u1",
        rows: [{ __lineNumber: 2, skuId: "UNKNOWN-SKU", quantity: "1" }],
        existingEntries: [],
      });
      expect(result.issues).toContainEqual({
        line: 2,
        message: 'SKU "UNKNOWN-SKU" not found in catalog.',
      });
    });

    it("skips pin SKUs without mutating them", async () => {
      const result = await applyBulkCollectionUpdate({
        ownerUid: "u1",
        rows: [{ __lineNumber: 2, skuId: "PIN-CF-01", quantity: "5" }],
        existingEntries: [{ id: "pin-doc", skuId: "PIN-CF-01", quantity: 1 }],
      });
      expect(result.issues).toContainEqual({
        line: 2,
        message: "Pins are not included in Story Deck bulk import.",
      });
      expect(result.created).toBe(0);
      expect(result.updated).toBe(0);
      expect(result.deleted).toBe(0);
      expect(mockBatchCommit).not.toHaveBeenCalled();
    });

    it("updates pin SKUs when allowPins is enabled", async () => {
      const result = await applyBulkCollectionUpdate({
        ownerUid: "u1",
        rows: [{ __lineNumber: 2, skuId: "PIN-CF-01", quantity: "5" }],
        existingEntries: [{ id: "pin-doc", skuId: "PIN-CF-01", quantity: 1 }],
        allowPins: true,
      });
      expect(result.issues).toEqual([]);
      expect(result.updated).toBe(1);
      expect(mockBatchCommit).toHaveBeenCalled();
    });

    it("returns issues when duplicate SKU in rows", async () => {
      const result = await applyBulkCollectionUpdate({
        ownerUid: "u1",
        rows: [
          { __lineNumber: 2, skuId: "LT24-ELS-01-DUN", quantity: "1" },
          { __lineNumber: 3, skuId: "LT24-ELS-01-DUN", quantity: "2" },
        ],
        existingEntries: [],
      });
      expect(result.issues).toContainEqual({
        line: 3,
        message: "Duplicate row for the same SKU.",
      });
    });

    it("creates new entry for valid row", async () => {
      const result = await applyBulkCollectionUpdate({
        ownerUid: "u1",
        rows: [{ __lineNumber: 2, skuId: "LT24-ELS-01-DUN", quantity: "2" }],
        existingEntries: [],
      });
      expect(result.created).toBe(1);
      expect(result.issues).toHaveLength(0);
      expect(mockBatchSet).toHaveBeenCalledWith(
        { id: "u1_LT24-ELS-01-DUN" },
        expect.objectContaining({ skuId: "LT24-ELS-01-DUN", quantity: 2, ownerUid: "u1" }),
        { merge: true },
      );
      expect(mockBatchCommit).toHaveBeenCalled();
    });

    it("applies the same create twice to one owner-scoped doc (idempotent path)", async () => {
      const payload = {
        ownerUid: "u1",
        rows: [{ skuId: "PIN-CF-02", quantity: 1 }],
        existingEntries: [],
        allowPins: true,
      };
      const expectedId = collectionEntryDocId("u1", "PIN-CF-02");

      await applyBulkCollectionUpdate(payload);
      await applyBulkCollectionUpdate(payload);

      expect(mockBatchSet).toHaveBeenCalledTimes(2);
      const firstRef = mockBatchSet.mock.calls[0][0];
      const secondRef = mockBatchSet.mock.calls[1][0];
      expect(firstRef).toEqual({ id: expectedId });
      expect(secondRef).toEqual({ id: expectedId });
    });

    it("uses distinct doc ids when two owners create the same SKU", async () => {
      const row = [{ skuId: "PIN-CF-02", quantity: 1 }];
      await applyBulkCollectionUpdate({
        ownerUid: "owner-a",
        rows: row,
        existingEntries: [],
        allowPins: true,
      });
      const idA = mockBatchSet.mock.calls.at(-1)[0].id;
      mockBatchSet.mockClear();
      await applyBulkCollectionUpdate({
        ownerUid: "owner-b",
        rows: row,
        existingEntries: [],
        allowPins: true,
      });
      const idB = mockBatchSet.mock.calls.at(-1)[0].id;
      expect(idA).toBe(collectionEntryDocId("owner-a", "PIN-CF-02"));
      expect(idB).toBe(collectionEntryDocId("owner-b", "PIN-CF-02"));
      expect(idA).not.toBe(idB);
    });

    it("sets absolute quantity on existing entry", async () => {
      const result = await applyBulkCollectionUpdate({
        ownerUid: "u1",
        rows: [{ __lineNumber: 2, skuId: "LT24-ELS-01-DUN", quantity: "5" }],
        existingEntries: [{ id: "existing-1", skuId: "LT24-ELS-01-DUN", quantity: 2 }],
      });
      expect(result.updated).toBe(1);
      expect(result.created).toBe(0);
      expect(mockBatchSet).toHaveBeenCalledWith(
        { id: "existing-1" },
        expect.objectContaining({ quantity: 5 }),
        { merge: true },
      );
    });

    it("keeps a zero-quantity ISO doc and deletes an unflagged duplicate", async () => {
      const result = await applyBulkCollectionUpdate({
        ownerUid: "u1",
        rows: [{ __lineNumber: 2, skuId: "LT24-ELS-01-DUN", quantity: "0" }],
        existingEntries: [
          { id: "iso-doc", skuId: "LT24-ELS-01-DUN", quantity: 1, tradeFlag: "iso" },
          { id: "plain-doc", skuId: "LT24-ELS-01-DUN", quantity: 1 },
        ],
      });
      expect(result.deleted).toBe(1);
      expect(result.updated).toBe(1);
      expect(mockBatchDelete).toHaveBeenCalledWith({ id: "plain-doc" });
      expect(mockBatchSet).toHaveBeenCalledWith(
        { id: "iso-doc" },
        expect.objectContaining({ quantity: 0, tradeFlag: "iso" }),
        { merge: true },
      );
    });

    it("deletes a UFT doc when the CSV quantity is 0", async () => {
      const result = await applyBulkCollectionUpdate({
        ownerUid: "u1",
        rows: [{ __lineNumber: 2, skuId: "LT24-ELS-01-DUN", quantity: "0" }],
        existingEntries: [
          { id: "uft-doc", skuId: "LT24-ELS-01-DUN", quantity: 1, tradeFlag: "uft" },
        ],
      });
      expect(result.deleted).toBe(1);
      expect(mockBatchDelete).toHaveBeenCalledWith({ id: "uft-doc" });
    });

    it("deletes all duplicate docs when quantity is 0", async () => {
      const result = await applyBulkCollectionUpdate({
        ownerUid: "u1",
        rows: [{ __lineNumber: 2, skuId: "LT24-ELS-01-DUN", quantity: "0" }],
        existingEntries: [
          { id: "existing-1", skuId: "LT24-ELS-01-DUN", quantity: 1 },
          { id: "existing-2", skuId: "LT24-ELS-01-DUN", quantity: 1 },
        ],
      });
      expect(result.deleted).toBe(2);
      expect(mockBatchDelete).toHaveBeenCalledTimes(2);
    });

    it("writes explicit tradeQuantity 0 when existing explicit value is malformed", async () => {
      const result = await applyBulkCollectionUpdate({
        ownerUid: "u1",
        rows: [{ __lineNumber: 2, skuId: "LT24-ELS-01-DUN", quantity: "3" }],
        existingEntries: [
          { id: "keep", skuId: "LT24-ELS-01-DUN", quantity: 3, tradeQuantity: 1.5 },
        ],
      });
      expect(result.updated).toBe(1);
      expect(mockBatchSet).toHaveBeenCalledWith(
        { id: "keep" },
        expect.objectContaining({ quantity: 3, tradeQuantity: 0 }),
        { merge: true },
      );
    });

    it("consolidates duplicate docs when setting a positive absolute quantity", async () => {
      const result = await applyBulkCollectionUpdate({
        ownerUid: "u1",
        rows: [{ __lineNumber: 2, skuId: "LT24-ELS-01-DUN", quantity: "4" }],
        existingEntries: [
          { id: "keep", skuId: "LT24-ELS-01-DUN", quantity: 1 },
          { id: "dup", skuId: "LT24-ELS-01-DUN", quantity: 1 },
        ],
      });
      expect(result.updated).toBe(1);
      expect(result.deleted).toBe(1);
      expect(mockBatchSet).toHaveBeenCalledWith(
        { id: "keep" },
        expect.objectContaining({ quantity: 4 }),
        { merge: true },
      );
      expect(mockBatchDelete).toHaveBeenCalledWith({ id: "dup" });
    });

    it("uses cardId+finish when skuId not provided", async () => {
      const result = await applyBulkCollectionUpdate({
        ownerUid: "u1",
        rows: [{ __lineNumber: 2, cardId: "LT24-ELS-01", finish: "DUN", quantity: "1" }],
        existingEntries: [],
      });
      expect(result.created).toBe(1);
      expect(result.issues).toHaveLength(0);
    });

    it("skips rows with quantity above the max and reports an issue", async () => {
      const result = await applyBulkCollectionUpdate({
        ownerUid: "u1",
        rows: [{ __lineNumber: 2, skuId: "LT24-ELS-01-DUN", quantity: "1000" }],
        existingEntries: [],
      });
      expect(result.issues).toContainEqual({
        line: 2,
        message: "Quantity 1000 exceeds the maximum of 999.",
      });
      expect(result.created).toBe(0);
      expect(mockBatchCommit).not.toHaveBeenCalled();
    });

    it("skips blank quantities and non-numeric quantities without writing", async () => {
      const result = await applyBulkCollectionUpdate({
        ownerUid: "u1",
        rows: [
          { __lineNumber: 2, skuId: "LT24-ELS-01-DUN", quantity: "  " },
          { __lineNumber: 3, skuId: "LT24-ELS-01-FOIL", quantity: "nope" },
          { __lineNumber: 4, skuId: "LT24-ELS-01-DUN", quantity: Number.POSITIVE_INFINITY },
        ],
        existingEntries: [],
      });
      expect(result.created).toBe(0);
      expect(mockBatchCommit).not.toHaveBeenCalled();
    });

    it("accepts a numeric quantity value", async () => {
      const result = await applyBulkCollectionUpdate({
        ownerUid: "u1",
        rows: [{ skuId: "LT24-ELS-01-DUN", quantity: 2 }],
        existingEntries: [],
      });
      expect(result.created).toBe(1);
    });

    it("stores tradeQuantity from CSV when valid", async () => {
      const result = await applyBulkCollectionUpdate({
        ownerUid: "u1",
        rows: [{ __lineNumber: 2, skuId: "LT24-ELS-01-DUN", quantity: "3", tradeQuantity: "2" }],
        existingEntries: [],
      });
      expect(result.created).toBe(1);
      expect(mockBatchSet).toHaveBeenCalledWith(
        { id: "u1_LT24-ELS-01-DUN" },
        expect.objectContaining({ tradeQuantity: 2, quantity: 3 }),
        { merge: true },
      );
    });

    it("resets tradeQuantity when CSV uses auto", async () => {
      const result = await applyBulkCollectionUpdate({
        ownerUid: "u1",
        rows: [{ __lineNumber: 2, skuId: "LT24-ELS-01-DUN", quantity: "2", tradeQuantity: "auto" }],
        existingEntries: [
          { id: "keeper", skuId: "LT24-ELS-01-DUN", quantity: 2, tradeQuantity: 1 },
        ],
      });
      expect(result.updated).toBe(1);
      expect(mockBatchSet).toHaveBeenCalledWith(
        { id: "keeper" },
        expect.objectContaining({ tradeQuantity: { _type: "deleteField" } }),
        { merge: true },
      );
    });

    it("skips conflicting rows without writes when resolve mode is skip", async () => {
      const result = await applyBulkCollectionUpdate({
        ownerUid: "u1",
        rows: [{ skuId: "LT24-ELS-01-DUN", quantity: "3", tradeQuantity: "2" }],
        existingEntries: [
          { id: "keeper", skuId: "LT24-ELS-01-DUN", quantity: 2, tradeFlag: "iso" },
        ],
        resolveIsoTradeQuantityConflicts: "skip",
      });
      expect(result.updated).toBe(0);
      expect(mockBatchCommit).not.toHaveBeenCalled();
    });

    it("preserves UFT flag from duplicate docs on import", async () => {
      const result = await applyBulkCollectionUpdate({
        ownerUid: "u1",
        rows: [{ skuId: "LT24-ELS-01-DUN", quantity: "2", tradeQuantity: "1" }],
        existingEntries: [
          { id: "keeper", skuId: "LT24-ELS-01-DUN", quantity: 1 },
          { id: "dupe", skuId: "LT24-ELS-01-DUN", quantity: 1, tradeFlag: "uft", tradeQuantity: 1 },
        ],
      });
      expect(result.updated).toBe(1);
      expect(mockBatchSet).toHaveBeenCalledWith(
        { id: "keeper" },
        expect.objectContaining({ tradeFlag: "uft", tradeQuantity: 1 }),
        { merge: true },
      );
    });

    it("applies cardId+finish rows through the same resolver as ISO preflight", async () => {
      const result = await applyBulkCollectionUpdate({
        ownerUid: "u1",
        rows: [
          {
            __lineNumber: 2,
            cardId: "LT24-ELS-01",
            finish: "DUN",
            quantity: "2",
            tradeQuantity: "1",
          },
        ],
        existingEntries: [
          { id: "keeper", skuId: "LT24-ELS-01-DUN", quantity: 2, tradeFlag: "iso" },
        ],
      });
      expect(result.updated).toBe(1);
      expect(mockBatchSet).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ tradeQuantity: 1 }),
        expect.anything(),
      );
    });

    it("removes ISO when importing positive tradeQuantity and resolve mode is remove", async () => {
      const result = await applyBulkCollectionUpdate({
        ownerUid: "u1",
        rows: [{ skuId: "LT24-ELS-01-DUN", quantity: "2", tradeQuantity: "1" }],
        existingEntries: [
          { id: "keeper", skuId: "LT24-ELS-01-DUN", quantity: 2, tradeFlag: "iso" },
        ],
        resolveIsoTradeQuantityConflicts: "remove",
      });
      expect(result.updated).toBe(1);
      expect(mockBatchSet).toHaveBeenCalledWith(
        { id: "keeper" },
        expect.not.objectContaining({ tradeFlag: "iso" }),
        { merge: true },
      );
    });

    it("rejects tradeQuantity greater than owned quantity", async () => {
      const result = await applyBulkCollectionUpdate({
        ownerUid: "u1",
        rows: [{ __lineNumber: 2, skuId: "LT24-ELS-01-DUN", quantity: "2", tradeQuantity: "5" }],
        existingEntries: [],
      });
      expect(result.issues[0]?.message).toMatch(/greater than owned quantity/);
      expect(mockBatchCommit).not.toHaveBeenCalled();
    });

    it("truncates notes longer than 500 characters", async () => {
      const longNotes = "n".repeat(520);
      const result = await applyBulkCollectionUpdate({
        ownerUid: "u1",
        rows: [{ __lineNumber: 2, skuId: "LT24-ELS-01-DUN", quantity: "1", notes: longNotes }],
        existingEntries: [],
      });
      expect(result.created).toBe(1);
      expect(result.issues).toHaveLength(0);
      expect(mockBatchSet).toHaveBeenCalledWith(
        { id: "u1_LT24-ELS-01-DUN" },
        expect.objectContaining({ notes: "n".repeat(500) }),
        { merge: true },
      );
    });
  });

  describe("parseTradeQuantityCsvCell", () => {
    it("parses auto reset and invalid values", () => {
      expect(parseTradeQuantityCsvCell("", 1)).toEqual({ kind: "unchanged" });
      expect(parseTradeQuantityCsvCell(null, 1)).toEqual({ kind: "unchanged" });
      expect(parseTradeQuantityCsvCell("auto", 1)).toEqual({ kind: "auto" });
      expect(parseTradeQuantityCsvCell("3", 1)).toEqual({ kind: "set", value: 3 });
      expect(parseTradeQuantityCsvCell("1000", 1).kind).toBe("invalid");
      expect(parseTradeQuantityCsvCell("nope", 1).kind).toBe("invalid");
    });
  });

  describe("findCsvTradeQuantityIsoConflicts", () => {
    it("detects ISO rows targeted for positive trade import", () => {
      const conflicts = findCsvTradeQuantityIsoConflicts(
        [{ skuId: "LT24-ELS-01-DUN", quantity: "2", tradeQuantity: "1", __lineNumber: 2 }],
        [{ id: "a", skuId: "LT24-ELS-01-DUN", quantity: 2, tradeFlag: "iso" }],
      );
      expect(conflicts).toHaveLength(1);
    });

    it("reports the row when the first import batch fails", async () => {
      mockBatchCommit.mockRejectedValueOnce(new Error("offline"));
      const result = await applyBulkCollectionUpdate({
        ownerUid: "u1",
        rows: [{ __lineNumber: 2, skuId: "LT24-ELS-01-DUN", quantity: "1" }],
        existingEntries: [],
      });
      expect(result.issues.some((issue) => issue.line === 2)).toBe(true);
      expect(result.created).toBe(0);
    });

    it("rolls back consolidation deletes when a batch fails", async () => {
      mockBatchCommit.mockRejectedValueOnce(new Error("offline"));
      const result = await applyBulkCollectionUpdate({
        ownerUid: "u1",
        rows: [{ __lineNumber: 2, skuId: "LT24-ELS-01-DUN", quantity: "2" }],
        existingEntries: [
          { id: "keeper", skuId: "LT24-ELS-01-DUN", quantity: 1 },
          { id: "dupe", skuId: "LT24-ELS-01-DUN", quantity: 1 },
        ],
      });
      expect(result.deleted).toBe(0);
      expect(result.updated).toBe(0);
      expect(result.issues.some((issue) => issue.line === 2)).toBe(true);
    });

    it("reports row line issues when a later import batch fails", async () => {
      const extraSkus = [];
      for (let i = 0; i < 401; i += 1) {
        const skuId = `LT24-ELS-01-FOIL-${String(i).padStart(3, "0")}`;
        extraSkus.push(skuId);
        collectiblesState.skus.push({ skuId, cardId: "LT24-ELS-01", finish: "FOIL" });
        collectiblesState.records[skuId] = {
          skuId,
          cardId: "LT24-ELS-01",
          finish: "FOIL",
          card: { collectibleType: "card", category: "story" },
        };
      }
      const rows = extraSkus.map((skuId, index) => ({
        __lineNumber: index + 2,
        skuId,
        quantity: "1",
      }));
      mockBatchCommit
        .mockResolvedValueOnce(undefined)
        .mockRejectedValueOnce(new Error("quota exceeded"));
      const result = await applyBulkCollectionUpdate({
        ownerUid: "u1",
        rows,
        existingEntries: [],
      });
      expect(result.issues.some((issue) => issue.line === 402)).toBe(true);
      expect(mockBatchCommit).toHaveBeenCalledTimes(2);
    });

    it("detects ISO conflicts for cardId+finish rows", () => {
      expect(
        resolveBulkCollectionRowSkuId({
          cardId: "LT24-ELS-01",
          finish: "DUN",
          quantity: "2",
          tradeQuantity: "1",
        }),
      ).toBe("LT24-ELS-01-DUN");
      const conflicts = findCsvTradeQuantityIsoConflicts(
        [
          {
            cardId: "LT24-ELS-01",
            finish: "DUN",
            quantity: "2",
            tradeQuantity: "1",
            __lineNumber: 2,
          },
        ],
        [{ id: "a", skuId: "LT24-ELS-01-DUN", quantity: 2, tradeFlag: "iso" }],
      );
      expect(conflicts).toHaveLength(1);
    });
  });
});
