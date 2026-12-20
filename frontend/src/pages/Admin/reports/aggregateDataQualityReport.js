import {
  getCollectibleRecord,
  getFinishesForCard,
  getSkuRecord,
  toSkuId,
} from "../../../data/collectibles";
import { resolveCollectionEntrySkuId } from "../../Collection/utils/collectionEntrySku";

export const DATA_QUALITY_REASON = Object.freeze({
  UNRESOLVABLE: "unresolvable",
  UNKNOWN_SKU: "unknown-sku",
  INVALID_FINISH: "invalid-finish",
});

const REASON_LABELS = Object.freeze({
  [DATA_QUALITY_REASON.UNRESOLVABLE]: "Unresolvable entry",
  [DATA_QUALITY_REASON.UNKNOWN_SKU]: "Unknown catalog SKU",
  [DATA_QUALITY_REASON.INVALID_FINISH]: "Invalid finish or foil",
});

export function dataQualityReasonLabel(reason) {
  return REASON_LABELS[reason] ?? reason;
}

function normalizeFinish(value) {
  if (typeof value !== "string" || !value.trim()) {
    return null;
  }
  return value.trim().toUpperCase();
}

function rawSkuFromEntry(entry) {
  for (const key of ["skuId", "sku", "skuid"]) {
    const raw = entry?.[key];
    if (typeof raw === "string" && raw.trim().length > 0) {
      return raw.trim().toUpperCase();
    }
  }
  return "";
}

function skuRecordIsPin(skuRecord) {
  const card = skuRecord?.card;
  return card?.collectibleType === "pin" || card?.category === "pin";
}

/**
 * Validates legacy cardId / finish fields even when a catalog skuId is present.
 * @param {Record<string, unknown>} entry
 * @param {string} rawSku uppercased catalog sku when present
 * @returns {{ reason: string; detail: string } | null}
 */
function validateLegacyCardAndFinishFields(entry, rawSku) {
  const cardId = typeof entry?.cardId === "string" ? entry.cardId.trim() : "";
  const finish = normalizeFinish(entry?.finish);

  if (!cardId && finish && rawSku) {
    const skuRecord = getSkuRecord(rawSku);
    if (skuRecord) {
      if (skuRecordIsPin(skuRecord)) {
        return {
          reason: DATA_QUALITY_REASON.INVALID_FINISH,
          detail: `Pin SKU "${rawSku}" must not have a finish (got "${finish}").`,
        };
      }
      const catalogFinish =
        typeof skuRecord.finish === "string" ? skuRecord.finish.toUpperCase() : null;
      if (catalogFinish && finish !== catalogFinish) {
        return {
          reason: DATA_QUALITY_REASON.INVALID_FINISH,
          detail: `SKU "${rawSku}" has finish ${catalogFinish}, but entry finish is "${finish}".`,
        };
      }
    }
    return null;
  }

  if (!cardId) {
    return null;
  }

  const collectible = getCollectibleRecord(cardId);
  const isPin = collectible?.collectibleType === "pin" || collectible?.category === "pin";

  if (!collectible) {
    return {
      reason: DATA_QUALITY_REASON.UNKNOWN_SKU,
      detail: `Card id "${cardId}" is not in the catalog.`,
    };
  }

  if (isPin) {
    if (finish) {
      return {
        reason: DATA_QUALITY_REASON.INVALID_FINISH,
        detail: `Pin "${cardId}" must not have a finish (got "${finish}").`,
      };
    }
    if (!rawSku) {
      const pinSku = resolveCollectionEntrySkuId(entry);
      if (!pinSku || !getSkuRecord(pinSku)) {
        return {
          reason: DATA_QUALITY_REASON.UNRESOLVABLE,
          detail: `Pin entry for "${cardId}" could not be resolved to a catalog SKU.`,
        };
      }
    }
    return null;
  }

  if (finish) {
    const allowed = getFinishesForCard(cardId);
    if (allowed.length > 0 && !allowed.includes(finish)) {
      return {
        reason: DATA_QUALITY_REASON.INVALID_FINISH,
        detail: `Finish "${finish}" is not valid for ${cardId} (allowed: ${allowed.join(", ")}).`,
      };
    }
    const built = toSkuId(cardId, finish);
    const builtUpper = built ? built.toUpperCase() : "";
    if (!builtUpper || !getSkuRecord(builtUpper)) {
      return {
        reason: DATA_QUALITY_REASON.INVALID_FINISH,
        detail: `cardId "${cardId}" with finish "${finish}" does not resolve to a catalog SKU.`,
      };
    }
    if (rawSku && builtUpper !== rawSku) {
      return {
        reason: DATA_QUALITY_REASON.INVALID_FINISH,
        detail: `skuId "${rawSku}" does not match cardId "${cardId}" with finish "${finish}".`,
      };
    }
    return null;
  }

  if (!rawSku) {
    return {
      reason: DATA_QUALITY_REASON.UNRESOLVABLE,
      detail: `Story or herald card "${cardId}" is missing finish or skuId.`,
    };
  }

  return null;
}

/**
 * @param {Record<string, unknown>} entry Firestore collection doc (includes `id` when hydrated).
 * @returns {{ reason: string; detail: string } | null}
 */
export function classifyCollectionEntryQuality(entry) {
  const rawSku = rawSkuFromEntry(entry);
  if (rawSku && !getSkuRecord(rawSku)) {
    return {
      reason: DATA_QUALITY_REASON.UNKNOWN_SKU,
      detail: `SKU "${rawSku}" is not in the catalog.`,
    };
  }

  const legacyIssue = validateLegacyCardAndFinishFields(entry, rawSku);
  if (legacyIssue) {
    return legacyIssue;
  }

  if (rawSku) {
    return null;
  }

  const resolved = resolveCollectionEntrySkuId(entry);
  if (!resolved) {
    return {
      reason: DATA_QUALITY_REASON.UNRESOLVABLE,
      detail: "Could not resolve skuId from entry fields or document id.",
    };
  }

  if (!getSkuRecord(resolved)) {
    return {
      reason: DATA_QUALITY_REASON.UNKNOWN_SKU,
      detail: `Resolved SKU "${resolved}" is not in the catalog.`,
    };
  }

  return null;
}

/**
 * @param {Array<Record<string, unknown>>} entries
 * @param {Map<string, { displayName?: string; email?: string }>} collectorsByUid
 */
export function aggregateDataQualityReport(entries, collectorsByUid) {
  /** @type {Record<string, number>} */
  const countsByReason = {};
  /** @type {Array<{
   *   entryId: string;
   *   ownerUid: string;
   *   accountLabel: string;
   *   reason: string;
   *   reasonLabel: string;
   *   detail: string;
   * }>} */
  const issues = [];

  for (const entry of entries ?? []) {
    const classification = classifyCollectionEntryQuality(entry);
    if (!classification) {
      continue;
    }

    const reason = classification.reason;
    countsByReason[reason] = (countsByReason[reason] ?? 0) + 1;

    const ownerUid = typeof entry.ownerUid === "string" ? entry.ownerUid : "";
    const collector = ownerUid ? collectorsByUid.get(ownerUid) : null;
    const accountLabel =
      (typeof collector?.displayName === "string" && collector.displayName.trim()) ||
      (typeof collector?.email === "string" && collector.email.trim()) ||
      ownerUid ||
      "—";

    issues.push({
      entryId: typeof entry.id === "string" ? entry.id : "",
      ownerUid,
      accountLabel,
      reason,
      reasonLabel: dataQualityReasonLabel(reason),
      detail: classification.detail,
    });
  }

  issues.sort((a, b) => {
    const accountCmp = a.accountLabel.localeCompare(b.accountLabel, undefined, {
      sensitivity: "base",
    });
    if (accountCmp !== 0) {
      return accountCmp;
    }
    const entryCmp = a.entryId.localeCompare(b.entryId);
    if (entryCmp !== 0) {
      return entryCmp;
    }
    return a.reason.localeCompare(b.reason);
  });

  return {
    totalMismatchCount: issues.length,
    countsByReason,
    issues,
    /** Import failures are not persisted in Firestore or queryable server-side today. */
    failedImportsTracked: false,
  };
}

export const DATA_QUALITY_ISSUE_DISPLAY_LIMIT = 500;

/**
 * @param {ReturnType<typeof aggregateDataQualityReport>["issues"]} issues
 * @param {{ search?: string; reason?: string }} filters
 */
export function filterDataQualityIssues(issues, filters = {}) {
  const search = (filters.search ?? "").trim().toLowerCase();
  const reasonFilter = filters.reason ?? "";

  return issues.filter((row) => {
    if (reasonFilter && row.reason !== reasonFilter) {
      return false;
    }
    if (!search) {
      return true;
    }
    return (
      row.accountLabel.toLowerCase().includes(search) ||
      row.ownerUid.toLowerCase().includes(search) ||
      row.entryId.toLowerCase().includes(search) ||
      row.detail.toLowerCase().includes(search) ||
      row.reasonLabel.toLowerCase().includes(search)
    );
  });
}
