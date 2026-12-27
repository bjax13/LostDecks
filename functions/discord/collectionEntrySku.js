"use strict";

const { getSkuRecord, toSkuId } = require("./collectibles");

function normalizeQuantityValue(value) {
  if (typeof value === "number" && Number.isFinite(value)) {
    return Math.max(0, Math.floor(value));
  }
  if (typeof value === "string" && value.trim().length > 0) {
    const parsed = Number(value.trim());
    if (Number.isFinite(parsed)) {
      return Math.max(0, Math.floor(parsed));
    }
  }
  return 0;
}

const OWNED_QUANTITY_FIELDS = ["quantity", "count", "copies", "total"];

function ownedQuantityFromEntry(entry) {
  if (!entry) {
    return 0;
  }
  for (const key of OWNED_QUANTITY_FIELDS) {
    if (!Object.hasOwn(entry, key)) {
      continue;
    }
    const raw = entry[key];
    if (raw == null) {
      continue;
    }
    if (typeof raw === "string" && raw.trim().length === 0) {
      continue;
    }
    return normalizeQuantityValue(raw);
  }
  return 1;
}

function collectionEntryDocId(ownerUid, skuId) {
  const owner = typeof ownerUid === "string" ? ownerUid.trim() : "";
  const sku = typeof skuId === "string" ? skuId.trim().toUpperCase() : "";
  if (!owner || !sku) {
    return null;
  }
  return `${owner}_${sku}`;
}

function rawLegacySkuField(entry) {
  for (const key of ["skuId", "sku", "skuid"]) {
    const raw = entry?.[key];
    if (typeof raw === "string" && raw.trim().length > 0) {
      return raw.trim();
    }
  }
  return "";
}

function resolveCollectionEntrySkuId(entry) {
  const rawSku = rawLegacySkuField(entry);
  if (rawSku) {
    return rawSku.toUpperCase();
  }

  const cardId = typeof entry?.cardId === "string" ? entry.cardId.trim() : "";
  if (cardId) {
    const finish = entry?.finish;
    if (finish) {
      const resolved = toSkuId(cardId, finish);
      return resolved ? resolved.toUpperCase() : null;
    }
    return cardId.toUpperCase();
  }

  const docId = typeof entry?.id === "string" ? entry.id.trim() : "";
  if (docId) {
    const normalized = docId.toUpperCase();
    if (getSkuRecord(normalized)) {
      return normalized;
    }
    const owner = typeof entry?.ownerUid === "string" ? entry.ownerUid.trim() : "";
    if (owner.length > 0) {
      const prefix = `${owner}_`;
      if (docId.startsWith(prefix)) {
        const suffix = docId.slice(prefix.length).toUpperCase();
        if (getSkuRecord(suffix)) {
          return suffix;
        }
      }
    }
    const underscoreIndex = docId.indexOf("_");
    if (underscoreIndex > 0) {
      const suffix = docId.slice(underscoreIndex + 1).toUpperCase();
      if (getSkuRecord(suffix)) {
        return suffix;
      }
    }
  }

  return null;
}

function collectionEntriesHydrationKey(entries = []) {
  return [...entries]
    .map((entry) => {
      const sku = resolveCollectionEntrySkuId(entry) ?? "";
      return `${entry.id ?? ""}:${sku}:${ownedQuantityFromEntry(entry)}`;
    })
    .sort()
    .join("|");
}

module.exports = {
  collectionEntriesHydrationKey,
  collectionEntryDocId,
  normalizeQuantityValue,
  ownedQuantityFromEntry,
  resolveCollectionEntrySkuId,
};
