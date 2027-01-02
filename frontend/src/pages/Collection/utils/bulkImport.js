import { collection, deleteField, doc, serverTimestamp, writeBatch } from "firebase/firestore";
import { datasetSkus, getSkuRecord, isRetiredPinId, toSkuId } from "../../../data/collectibles";
import {
  MAX_COLLECTION_NOTES_LENGTH,
  MAX_COLLECTION_QUANTITY,
} from "../../../lib/collectionLimits";
import { db } from "../../../lib/firebase";
import {
  hasStoredTradeQuantity,
  pickExplicitTradeQuantityFromDocs,
  resolveExplicitTradeQuantity,
} from "../../../lib/tradeableCount.js";
import { normalizeTradeFlag, TRADE_FLAG_ISO, TRADE_FLAG_UFT } from "../../../lib/tradeFlag.js";
import {
  collectionEntryDocId,
  ownedQuantityFromEntry,
  resolveCollectionEntrySkuId,
} from "./collectionEntrySku.js";

export {
  collectionEntryDocId,
  ownedQuantityFromEntry,
  resolveCollectionEntrySkuId,
} from "./collectionEntrySku.js";

const csvHeaders = ["skuId", "quantity", "notes", "tradeQuantity"];

export function isPinSkuId(skuId) {
  if (!skuId) {
    return false;
  }
  const record = getSkuRecord(String(skuId).trim());
  if (!record?.card) {
    return false;
  }
  return record.card.collectibleType === "pin" || record.card.category === "pin";
}

export function getStoryDeckCatalogSkus() {
  return datasetSkus.filter((sku) => !isPinSkuId(sku.skuId));
}

/**
 * Group collection docs by uppercased skuId.
 * @returns {Map<string, { skuId: string, quantity: number, docs: Array<{id: string, notes?: string, tradeFlag?: string}> }>}
 */
export function groupCollectionEntriesBySku(entries) {
  const grouped = new Map();

  for (const entry of entries ?? []) {
    const key = resolveCollectionEntrySkuId(entry);
    if (!key) {
      continue;
    }
    const quantity = ownedQuantityFromEntry(entry);
    const existing = grouped.get(key);
    if (!existing) {
      grouped.set(key, {
        skuId: key,
        quantity,
        docs: [
          {
            id: entry.id,
            notes: entry.notes,
            tradeFlag: entry.tradeFlag,
            ...(hasStoredTradeQuantity(entry) ? { tradeQuantity: entry.tradeQuantity } : {}),
          },
        ],
      });
      continue;
    }
    existing.quantity += quantity;
    existing.docs.push({
      id: entry.id,
      notes: entry.notes,
      tradeFlag: entry.tradeFlag,
      ...(hasStoredTradeQuantity(entry) ? { tradeQuantity: entry.tradeQuantity } : {}),
    });
  }

  return grouped;
}

function sortStoryDeckSkus(skus) {
  return [...skus].sort((a, b) => {
    const finishA = a.finish ? a.finish.toUpperCase() : "";
    const finishB = b.finish ? b.finish.toUpperCase() : "";

    if (finishA !== finishB) {
      if (!finishA) return 1;
      if (!finishB) return -1;
      if (finishA === "DUN") return -1;
      if (finishB === "DUN") return 1;
      return finishA.localeCompare(finishB);
    }

    return a.cardId.localeCompare(b.cardId);
  });
}

function escapeCsvValue(value) {
  if (value == null) {
    return "";
  }
  const stringValue = String(value);
  if (stringValue.includes('"') || stringValue.includes(",") || stringValue.includes("\n")) {
    return `"${stringValue.replace(/"/g, '""')}"`;
  }
  return stringValue;
}

/**
 * @param {{ mode?: "zeros" | "ones" | "current", entries?: Array }} [options]
 */
export function createStoryDeckCollectionCsv({ mode, entries = [] } = {}) {
  if (mode !== "zeros" && mode !== "ones" && mode !== "current") {
    throw new Error(`Unknown Story Deck CSV mode: ${mode}`);
  }

  const ownedBySku = mode === "current" ? groupCollectionEntriesBySku(entries) : null;
  const sortedSkus = sortStoryDeckSkus(getStoryDeckCatalogSkus());

  const rows = sortedSkus.map((sku) => {
    const skuId = String(sku.skuId).toUpperCase();
    let quantity = 0;
    if (mode === "ones") {
      quantity = 1;
    } else if (mode === "current") {
      quantity = ownedBySku.get(skuId)?.quantity ?? 0;
    }
    let tradeCell = "";
    if (mode === "current") {
      const group = ownedBySku?.get(skuId);
      const docs = group?.docs ?? [];
      const explicit = pickExplicitTradeQuantityFromDocs(docs);
      if (explicit !== undefined) {
        tradeCell = String(explicit);
      }
    }
    return [sku.skuId, String(quantity), "", tradeCell];
  });

  const csvLines = [csvHeaders, ...rows].map((row) => row.map(escapeCsvValue).join(","));
  return csvLines.join("\n");
}

/** @deprecated Prefer createStoryDeckCollectionCsv({ mode: "ones" }) */
export function createCollectionTemplateCsv() {
  return createStoryDeckCollectionCsv({ mode: "ones" });
}

const headerAliases = {
  skuid: "skuId",
  sku: "skuId",
  card: "cardId",
  cardid: "cardId",
  cardcode: "cardId",
  id: "cardId",
  finish: "finish",
  foil: "finish",
  variant: "finish",
  quantity: "quantity",
  qty: "quantity",
  count: "quantity",
  copies: "quantity",
  total: "quantity",
  notes: "notes",
  note: "notes",
  tradequantity: "tradeQuantity",
  trade_quantity: "tradeQuantity",
  tradeqty: "tradeQuantity",
  fortrade: "tradeQuantity",
};

function normalizeHeader(header) {
  if (!header) {
    return null;
  }
  const normalized = header
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, "");
  return headerAliases[normalized] ?? normalized;
}

function sanitizeRows(text) {
  if (typeof text !== "string") {
    return [];
  }

  let source = text;
  if (source.charCodeAt(0) === 0xfeff) {
    source = source.slice(1);
  }
  source = source.replace(/\r\n/g, "\n").replace(/\r/g, "\n");

  const rows = [];
  let current = "";
  let row = [];
  let inQuotes = false;

  for (let i = 0; i < source.length; i += 1) {
    const char = source[i];
    if (inQuotes) {
      if (char === '"') {
        if (source[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        current += char;
      }
      continue;
    }

    if (char === '"') {
      inQuotes = true;
      continue;
    }

    if (char === ",") {
      row.push(current);
      current = "";
      continue;
    }

    if (char === "\n") {
      row.push(current);
      rows.push(row);
      row = [];
      current = "";
      continue;
    }

    current += char;
  }

  if (current.length > 0 || row.length > 0) {
    row.push(current);
    rows.push(row);
  }

  return rows;
}

export function parseBulkCollectionCsv(text) {
  const matrix = sanitizeRows(text);
  if (matrix.length === 0) {
    return [];
  }

  const headers = matrix[0].map(normalizeHeader);
  const rows = [];

  for (let i = 1; i < matrix.length; i += 1) {
    const rawRow = matrix[i];
    const values = rawRow ?? [];
    if (values.every((value) => (value ?? "").trim().length === 0)) {
      continue;
    }

    const record = { __lineNumber: i + 1 };
    headers.forEach((header, index) => {
      if (!header) {
        return;
      }
      if (record[header] !== undefined) {
        return;
      }
      const value = values[index] ?? "";
      record[header] = value.trim();
    });

    rows.push(record);
  }

  return rows;
}

function toNumber(value) {
  if (value === null || value === undefined) {
    return null;
  }
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return null;
  }
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

function toUniqueKey(skuId) {
  return skuId ? `sku:${skuId}` : null;
}

function readDocsTradeFlag(docs) {
  let flag = null;
  for (const docRow of docs ?? []) {
    const next = normalizeTradeFlag(docRow.tradeFlag);
    if (next === TRADE_FLAG_ISO) return TRADE_FLAG_ISO;
    if (next) flag = next;
  }
  return flag;
}

function readDocsNotes(docs) {
  for (const docRow of docs ?? []) {
    if (typeof docRow.notes === "string" && docRow.notes.trim().length > 0) {
      return docRow.notes.trim();
    }
  }
  return undefined;
}

/**
 * @returns {{ kind: "unchanged" } | { kind: "auto" } | { kind: "set", value: number } | { kind: "invalid", message: string }}
 */
export function parseTradeQuantityCsvCell(raw, line) {
  if (raw === undefined || raw === null) {
    return { kind: "unchanged" };
  }
  const trimmed = String(raw).trim();
  if (trimmed.length === 0) {
    return { kind: "unchanged" };
  }
  if (/^auto$/i.test(trimmed)) {
    return { kind: "auto" };
  }
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed !== Math.floor(parsed)) {
    return { kind: "invalid", message: `Invalid for-trade value "${trimmed}" on line ${line}.` };
  }
  if (parsed < 0 || parsed > 999) {
    return {
      kind: "invalid",
      message: `For-trade value must be between 0 and 999 on line ${line}.`,
    };
  }
  return { kind: "set", value: parsed };
}

/**
 * Resolve a bulk CSV / apply row to a catalog skuId (skuId column or cardId+finish).
 * @returns {string | null}
 */
export function resolveBulkCollectionRowSkuId(row) {
  const rawSku = row.skuId ?? row.skuid ?? null;
  let skuId = rawSku ? String(rawSku).trim().toUpperCase() : null;
  if (!skuId) {
    const rawCard = row.cardId ?? row.card ?? null;
    const rawFinish = row.finish ?? null;
    if (rawCard && rawFinish) {
      skuId = toSkuId(String(rawCard).trim().toUpperCase(), String(rawFinish).trim().toUpperCase());
    }
  }
  return skuId;
}

export function findCsvTradeQuantityIsoConflicts(rows, existingEntries) {
  const existingBySku = groupCollectionEntriesBySku(existingEntries);
  const conflicts = [];
  for (const row of rows ?? []) {
    const skuId = resolveBulkCollectionRowSkuId(row);
    if (!skuId) continue;
    const parsed = parseTradeQuantityCsvCell(row.tradeQuantity, row.__lineNumber ?? "?");
    if (parsed.kind !== "set" || parsed.value <= 0) {
      continue;
    }
    const group = existingBySku.get(skuId);
    if (readDocsTradeFlag(group?.docs) === TRADE_FLAG_ISO) {
      conflicts.push({ line: row.__lineNumber ?? "?", skuId });
    }
  }
  return conflicts;
}

export async function applyBulkCollectionUpdate({
  ownerUid,
  rows,
  existingEntries,
  allowPins = false,
  resolveIsoTradeQuantityConflicts = "remove",
}) {
  if (!ownerUid) {
    throw new Error("You need to be signed in to update your collection.");
  }

  const existingBySku = groupCollectionEntriesBySku(existingEntries);
  const seenKeys = new Set();
  const operations = [];
  const issues = [];

  let created = 0;
  let updated = 0;
  let deleted = 0;

  const collectionRef = collection(db, "collections");

  rows.forEach((row) => {
    const line = row.__lineNumber ?? "?";
    const skuId = resolveBulkCollectionRowSkuId(row);

    if (!skuId) {
      issues.push({ line, message: "Missing skuId, or cardId+finish." });
      return;
    }

    const skuRecord = getSkuRecord(skuId);
    if (!skuRecord || isRetiredPinId(skuId)) {
      issues.push({ line, message: `SKU "${skuId}" not found in catalog.` });
      return;
    }

    if (!allowPins && isPinSkuId(skuId)) {
      issues.push({
        line,
        message: "Pins are not included in Story Deck bulk import.",
      });
      return;
    }

    const uniqueKey = toUniqueKey(skuId);
    if (uniqueKey && seenKeys.has(uniqueKey)) {
      issues.push({ line, message: "Duplicate row for the same SKU." });
      return;
    }
    if (uniqueKey) {
      seenKeys.add(uniqueKey);
    }

    const quantityValue = row.quantity ?? null;
    const quantityNumber = toNumber(quantityValue);
    if (quantityNumber === null) {
      return;
    }

    const normalizedQuantity = Math.max(0, Math.round(quantityNumber));
    if (normalizedQuantity > MAX_COLLECTION_QUANTITY) {
      issues.push({
        line,
        message: `Quantity ${normalizedQuantity} exceeds the maximum of ${MAX_COLLECTION_QUANTITY}.`,
      });
      return;
    }

    const existingGroup = existingBySku.get(skuId);
    const existingDocs = existingGroup?.docs ?? [];
    const tradeQtyCell = parseTradeQuantityCsvCell(row.tradeQuantity, line);
    if (tradeQtyCell.kind === "invalid") {
      issues.push({ line, message: tradeQtyCell.message });
      return;
    }

    const isoConflict =
      tradeQtyCell.kind === "set" &&
      tradeQtyCell.value > 0 &&
      readDocsTradeFlag(existingDocs) === TRADE_FLAG_ISO;
    if (isoConflict && resolveIsoTradeQuantityConflicts === "skip") {
      return;
    }

    const explicitBeforeWrite = pickExplicitTradeQuantityFromDocs(existingDocs);

    if (normalizedQuantity === 0) {
      const isoDoc = existingDocs.find((existingDoc) => existingDoc.tradeFlag === "iso");
      if (isoDoc?.id) {
        const isoPayload = {
          ownerUid,
          skuId,
          quantity: 0,
          tradeFlag: "iso",
          updatedAt: serverTimestamp(),
        };
        if (explicitBeforeWrite !== undefined) {
          isoPayload.tradeQuantity = 0;
        }
        operations.push({
          type: "set",
          ref: doc(collectionRef, isoDoc.id),
          data: isoPayload,
          merge: true,
        });
        updated += 1;
        existingDocs.forEach((existingDoc) => {
          if (!existingDoc.id || existingDoc.id === isoDoc.id) {
            return;
          }
          operations.push({ type: "delete", ref: doc(collectionRef, existingDoc.id) });
          deleted += 1;
        });
        return;
      }

      existingDocs.forEach((existingDoc) => {
        if (!existingDoc.id) {
          return;
        }
        operations.push({ type: "delete", ref: doc(collectionRef, existingDoc.id) });
        deleted += 1;
      });
      return;
    }

    const keeper = existingDocs[0];
    let docRef;
    if (keeper?.id) {
      docRef = doc(collectionRef, keeper.id);
    } else {
      const newDocId = collectionEntryDocId(ownerUid, skuId);
      if (!newDocId) {
        issues.push({ line, message: "Could not resolve document id for SKU." });
        return;
      }
      docRef = doc(collectionRef, newDocId);
    }
    const payload = {
      ownerUid,
      skuId,
      quantity: normalizedQuantity,
      updatedAt: serverTimestamp(),
    };
    const mergedNotes = readDocsNotes(existingDocs);
    if (typeof row.notes === "string" && row.notes.trim().length > 0) {
      payload.notes = row.notes.trim().slice(0, MAX_COLLECTION_NOTES_LENGTH);
    } else if (mergedNotes) {
      payload.notes = mergedNotes.slice(0, MAX_COLLECTION_NOTES_LENGTH);
    }

    const mergedFlag = readDocsTradeFlag(existingDocs);
    if (tradeQtyCell.kind === "auto") {
      payload.tradeQuantity = deleteField();
    } else if (tradeQtyCell.kind === "set") {
      if (tradeQtyCell.value > normalizedQuantity) {
        issues.push({
          line,
          message: `For-trade value ${tradeQtyCell.value} is greater than owned quantity ${normalizedQuantity}.`,
        });
        return;
      }
      payload.tradeQuantity = tradeQtyCell.value;
    } else if (explicitBeforeWrite !== undefined) {
      payload.tradeQuantity = resolveExplicitTradeQuantity(explicitBeforeWrite, normalizedQuantity);
    }

    let resolvedFlag = mergedFlag;
    if (tradeQtyCell.kind === "set" && tradeQtyCell.value > 0) {
      if (isoConflict && resolveIsoTradeQuantityConflicts === "remove") {
        resolvedFlag = mergedFlag === TRADE_FLAG_UFT ? TRADE_FLAG_UFT : null;
      } else if (resolvedFlag === TRADE_FLAG_ISO) {
        resolvedFlag = null;
      } else if (resolvedFlag === TRADE_FLAG_UFT) {
        resolvedFlag = TRADE_FLAG_UFT;
      } else {
        resolvedFlag = null;
      }
    }
    if (resolvedFlag) {
      payload.tradeFlag = resolvedFlag;
    } else if (mergedFlag && tradeQtyCell.kind === "set" && tradeQtyCell.value > 0) {
      payload.tradeFlag = deleteField();
    }

    const countedAs = keeper?.id ? "updated" : "created";
    operations.push({ type: "set", ref: docRef, data: payload, merge: true, line, countedAs });
    if (keeper?.id) {
      updated += 1;
    } else {
      created += 1;
    }

    // Consolidate duplicates: keep one doc, delete the rest.
    for (let index = 1; index < existingDocs.length; index += 1) {
      const extra = existingDocs[index];
      if (!extra?.id) {
        continue;
      }
      operations.push({ type: "delete", ref: doc(collectionRef, extra.id), line });
      deleted += 1;
    }
  });

  if (operations.length > 0) {
    const chunkSize = 400;
    for (let start = 0; start < operations.length; start += chunkSize) {
      const batch = writeBatch(db);
      const slice = operations.slice(start, start + chunkSize);
      slice.forEach((operation) => {
        if (operation.type === "delete") {
          batch.delete(operation.ref);
        } else {
          batch.set(operation.ref, operation.data, { merge: operation.merge });
        }
      });
      try {
        await batch.commit();
      } catch (batchError) {
        const reportedLines = new Set();
        for (const operation of slice) {
          if (operation.type === "set") {
            if (operation.countedAs === "created") {
              created = Math.max(0, created - 1);
            } else {
              updated = Math.max(0, updated - 1);
            }
            if (operation.line != null && !reportedLines.has(operation.line)) {
              reportedLines.add(operation.line);
              issues.push({
                line: operation.line,
                message:
                  "This row was not saved because a later batch failed. Rows before it may have applied; refresh and retry the remaining lines.",
              });
            }
          } else if (operation.type === "delete") {
            deleted = Math.max(0, deleted - 1);
          }
        }
        if (reportedLines.size === 0) {
          issues.push({
            line: "?",
            message: batchError?.message ?? "Bulk import batch failed.",
          });
        }
        break;
      }
    }
  }

  return {
    created,
    updated,
    deleted,
    issues,
  };
}
