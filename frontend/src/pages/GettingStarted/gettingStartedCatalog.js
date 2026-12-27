import {
  datasetSkus,
  datasetStories,
  getCollectibleRecord,
  pinDatasetMeta,
} from "../../data/collectibles";
import { groupCollectionEntriesBySku, isPinSkuId } from "../Collection/utils/bulkImport.js";
import {
  ownedQuantityFromEntry,
  resolveCollectionEntrySkuId,
} from "../Collection/utils/collectionEntrySku.js";

export {
  ownedQuantityFromEntry,
  resolveCollectionEntrySkuId,
} from "../Collection/utils/collectionEntrySku.js";

export const DEFAULT_MANUAL_QUANTITY = 0;

const SECTION_DEFINITIONS = [
  {
    id: "story-foils",
    label: "Story Foils",
    includes: (card, finish) => card.category === "story" && finish === "FOIL",
  },
  {
    id: "story-dun",
    label: "Story Dun",
    includes: (card, finish) => card.category === "story" && finish === "DUN",
  },
  {
    id: "heralds-foil",
    label: "Heralds (Foil)",
    includes: (card, finish) => card.category === "herald" && finish === "FOIL",
  },
  {
    id: "heralds-dun",
    label: "Heralds (Dun)",
    includes: (card, finish) => card.category === "herald" && finish === "DUN",
  },
  {
    id: "nonsense-dun",
    label: "Nonsense (Dun)",
    includes: (card, finish) => card.category === "nonsense" && finish === "DUN",
  },
  {
    id: "nonsense-foil",
    label: "Nonsense (Foil)",
    includes: (card, finish) => card.category === "nonsense" && finish === "FOIL",
  },
  {
    id: "pins",
    label: "Pin Collections",
    includes: (card) => card.collectibleType === "pin" || card.category === "pin",
  },
];

const storyOrder = new Map(datasetStories.map((story, index) => [story.title, index]));
const pinSeriesOrder = new Map(
  (pinDatasetMeta.series ?? []).map((seriesLabel, index) => [seriesLabel, index]),
);

function compareCards(a, b) {
  if (a.card.number !== b.card.number) {
    return (a.card.number ?? Number.MAX_SAFE_INTEGER) - (b.card.number ?? Number.MAX_SAFE_INTEGER);
  }
  return a.card.displayName.localeCompare(b.card.displayName);
}

function compareGroups(a, b, sectionId) {
  if (sectionId === "pins") {
    const rankA = pinSeriesOrder.get(a.label) ?? Number.MAX_SAFE_INTEGER;
    const rankB = pinSeriesOrder.get(b.label) ?? Number.MAX_SAFE_INTEGER;
    if (rankA !== rankB) return rankA - rankB;
    return a.label.localeCompare(b.label);
  }
  const rankA = storyOrder.get(a.label) ?? Number.MAX_SAFE_INTEGER;
  const rankB = storyOrder.get(b.label) ?? Number.MAX_SAFE_INTEGER;
  if (rankA !== rankB) return rankA - rankB;
  return a.label.localeCompare(b.label);
}

function buildGettingStartedTree() {
  return SECTION_DEFINITIONS.map((section) => {
    const groups = new Map();

    for (const sku of datasetSkus) {
      const card = getCollectibleRecord(sku.cardId);
      const finish = sku.finish?.toUpperCase() ?? null;
      if (!card || !section.includes(card, finish)) {
        continue;
      }

      const groupLabel = card.category === "herald" ? "Heraldic Order" : card.storyTitle;
      if (!groups.has(groupLabel)) groups.set(groupLabel, []);
      groups.get(groupLabel).push({
        skuId: sku.skuId,
        cardId: card.id,
        label: card.displayName,
        finish,
        card,
      });
    }

    const children = Array.from(groups.entries())
      .map(([label, skus]) => ({
        id: `${section.id}:${label}`,
        label,
        skus: skus.sort(compareCards),
      }))
      .sort((a, b) => compareGroups(a, b, section.id));

    return { id: section.id, label: section.label, children };
  });
}

export const gettingStartedTree = buildGettingStartedTree();

/** @typedef {"pins" | "cards" | "both"} CollectibleType */

export const COLLECTIBLE_TYPE_PINS = "pins";
export const COLLECTIBLE_TYPE_CARDS = "cards";
export const COLLECTIBLE_TYPE_BOTH = "both";

/**
 * Filter the review tree for pin-only, card-only, or combined collectors.
 * @param {typeof gettingStartedTree} [tree]
 * @param {CollectibleType | null} collectibleType
 */
export function filterGettingStartedTree(tree = gettingStartedTree, collectibleType = null) {
  if (collectibleType === COLLECTIBLE_TYPE_PINS) {
    return tree.filter((section) => section.id === "pins");
  }
  if (collectibleType === COLLECTIBLE_TYPE_CARDS) {
    return tree.filter((section) => section.id !== "pins");
  }
  return tree;
}

/** Pin review limited to the ChasmFriends series already in the catalog tree. */
export function filterChasmFriendsTree(tree = gettingStartedTree) {
  return filterGettingStartedTree(tree, COLLECTIBLE_TYPE_PINS)
    .map((section) => ({
      ...section,
      children: section.children.filter((group) => group.label === "ChasmFriends"),
    }))
    .filter((section) => section.children.length > 0);
}

export function includesPins(collectibleType) {
  return collectibleType === COLLECTIBLE_TYPE_PINS || collectibleType === COLLECTIBLE_TYPE_BOTH;
}

export function includesCards(collectibleType) {
  return collectibleType === COLLECTIBLE_TYPE_CARDS || collectibleType === COLLECTIBLE_TYPE_BOTH;
}

/**
 * Infer Getting Started `collectibleType` from absolute pick quantities (e.g. pending manual review).
 *
 * @param {Record<string, number> | null | undefined} quantities
 * @returns {CollectibleType}
 */
export function collectibleTypeFromPickQuantities(quantities) {
  let hasPins = false;
  let hasCards = false;
  for (const [skuId, rawQty] of Object.entries(quantities ?? {})) {
    const qty =
      typeof rawQty === "number" && Number.isFinite(rawQty) ? Math.max(0, Math.floor(rawQty)) : 0;
    if (qty <= 0) {
      continue;
    }
    if (isPinSkuId(skuId)) {
      hasPins = true;
    } else {
      hasCards = true;
    }
    if (hasPins && hasCards) {
      return COLLECTIBLE_TYPE_BOTH;
    }
  }
  if (hasPins) {
    return COLLECTIBLE_TYPE_PINS;
  }
  if (hasCards) {
    return COLLECTIBLE_TYPE_CARDS;
  }
  return COLLECTIBLE_TYPE_BOTH;
}

export function createCoverageState(defaultStatus, tree = gettingStartedTree) {
  return Object.fromEntries(
    tree.flatMap((section) => section.children.map((group) => [group.id, defaultStatus])),
  );
}

function needsNonsenseDisambiguation(sku, groupSkus) {
  const number = sku.card?.number;
  if (number == null || !groupSkus || sku.card?.category !== "nonsense") {
    return false;
  }
  return groupSkus.filter((entry) => entry.card?.number === number).length > 1;
}

function isPinSku(sku) {
  return sku.card?.collectibleType === "pin" || sku.card?.category === "pin";
}

export function formatSkuNumberLabel(sku) {
  // Pins are identified by name (Shredhead, etc.), not catalog numbers.
  if (isPinSku(sku)) {
    return sku.label || sku.card?.displayName || sku.card?.name || "Pin";
  }
  const number = sku.card?.number;
  if (number == null) {
    return sku.label;
  }
  return `#${number}`;
}

export function getSkuVariantLabel(sku, groupSkus = null) {
  if (!needsNonsenseDisambiguation(sku, groupSkus)) {
    return null;
  }
  const variantName = sku.card?.variantName;
  return variantName ? variantName.toLowerCase() : null;
}

/** Target column counts for the condensed SKU grid (wide / narrow viewports). */
export const CONDENSED_SKU_COLUMNS = 5;
export const CONDENSED_SKU_COLUMNS_NARROW = 2;
/** Pin names are long, so the review grid uses fewer columns and one row on a phone. */
export const CONDENSED_PIN_COLUMNS = 4;
export const CONDENSED_PIN_COLUMNS_NARROW = 1;

/**
 * Row/column CSS variables for a column-major condensed SKU grid.
 * Items fill down each column before starting the next.
 */
export function getCondensedSkuListStyle(
  itemCount,
  columnCount = CONDENSED_SKU_COLUMNS,
  narrowColumnCount = CONDENSED_SKU_COLUMNS_NARROW,
) {
  const gridVars = (count, maxColumns) => {
    const safeCount = Math.max(0, count);
    if (safeCount === 0) {
      return { rows: 1, cols: 1 };
    }
    const rows = Math.ceil(safeCount / maxColumns);
    const cols = Math.ceil(safeCount / rows);
    return { rows, cols };
  };

  const wide = gridVars(itemCount, columnCount);
  const narrow = gridVars(itemCount, narrowColumnCount);

  return {
    "--sku-rows": String(wide.rows),
    "--sku-cols": String(wide.cols),
    "--sku-rows-narrow": String(narrow.rows),
    "--sku-cols-narrow": String(narrow.cols),
  };
}

export function formatSkuQuantityAriaLabel({
  groupTitle,
  finishLabel = null,
  numberLabel,
  variantLabel = null,
}) {
  const variantPart = variantLabel
    ? ` ${variantLabel.charAt(0).toUpperCase()}${variantLabel.slice(1)}`
    : "";
  const finishPart = finishLabel ? ` ${finishLabel}` : "";
  return `${groupTitle}${finishPart}${variantPart} ${numberLabel} quantity`;
}

export function getSkuFinishLabel(sku) {
  const finish = String(sku.finish ?? "").toUpperCase();
  if (finish === "FOIL") return "Foil";
  if (finish === "DUN") return "Dun";
  return finish || "Finish";
}

export function formatReviewGroupLabel(group, section) {
  if (section.id === "pins") {
    // Section header is generic ("Pin Collections"); series names that already say
    // "Pin"/"Pins" stay as-is (e.g. Character Pin Series 1), others get " Pins".
    if (/\bpin/i.test(group.label)) {
      return group.label;
    }
    return `${group.label} Pins`;
  }
  return `${group.label} ${section.label}`;
}

export function getDefaultExpandedReviewIds(coverage, tree = gettingStartedTree) {
  const expanded = new Set(tree.map((section) => section.id));
  for (const section of tree) {
    for (const group of section.children) {
      if (coverage[group.id] === "some") {
        expanded.add(group.id);
      }
    }
  }
  return expanded;
}

function getGroupCoverageDefault(groupCoverage, defaultQuantity) {
  if (groupCoverage === "all") return 1;
  if (groupCoverage === "none") return 0;
  return defaultQuantity;
}

function parseSkuQuantity(raw, fallback) {
  const parsed = Number(raw);
  if (raw === "" || raw == null || !Number.isFinite(parsed)) {
    return fallback;
  }
  return parsed;
}

/**
 * Resolve a SKU quantity from an explicit map entry, else coverage defaults.
 * Map entry present → parse (invalid → coverage fallback); else all→1, none→0, some→defaultQuantity.
 */
export function resolveSkuQuantity(
  skuId,
  groupCoverage,
  quantities,
  defaultQuantity = DEFAULT_MANUAL_QUANTITY,
) {
  const fallback = getGroupCoverageDefault(groupCoverage, defaultQuantity);
  return Object.hasOwn(quantities, skuId)
    ? parseSkuQuantity(quantities[skuId], fallback)
    : fallback;
}

export function getGroupQuantityStats(
  group,
  coverage,
  quantities,
  defaultQuantity = DEFAULT_MANUAL_QUANTITY,
) {
  const groupCoverage = coverage[group.id];

  const stats = group.skus.reduce(
    (stats, sku) => {
      const quantity = resolveSkuQuantity(sku.skuId, groupCoverage, quantities, defaultQuantity);
      return {
        total: stats.total + quantity,
        unique: stats.unique + (quantity > 0 ? 1 : 0),
      };
    },
    { total: 0, unique: 0 },
  );
  return { ...stats, possible: group.skus.length };
}

export function getSectionQuantityStats(
  section,
  coverage,
  quantities,
  defaultQuantity = DEFAULT_MANUAL_QUANTITY,
) {
  return section.children.reduce(
    (stats, group) => {
      const groupStats = getGroupQuantityStats(group, coverage, quantities, defaultQuantity);
      return {
        total: stats.total + groupStats.total,
        unique: stats.unique + groupStats.unique,
        possible: stats.possible + groupStats.possible,
      };
    },
    { total: 0, unique: 0, possible: 0 },
  );
}

export function formatQuantitySummary({ total, unique, possible }) {
  return `${total} total ${unique}/${possible} unique`;
}

export function formatGroupQuantitySummary(
  group,
  coverage,
  quantities,
  defaultQuantity = DEFAULT_MANUAL_QUANTITY,
) {
  return formatQuantitySummary(getGroupQuantityStats(group, coverage, quantities, defaultQuantity));
}

export function getCollectionQuantityStats(
  tree,
  coverage,
  quantities,
  defaultQuantity = DEFAULT_MANUAL_QUANTITY,
) {
  return tree.reduce(
    (stats, section) => {
      const sectionStats = getSectionQuantityStats(section, coverage, quantities, defaultQuantity);
      return {
        total: stats.total + sectionStats.total,
        unique: stats.unique + sectionStats.unique,
        possible: stats.possible + sectionStats.possible,
      };
    },
    { total: 0, unique: 0, possible: 0 },
  );
}

export function formatCollectionQuantityNoun(collectibleType) {
  if (collectibleType === COLLECTIBLE_TYPE_PINS) return "pins";
  if (collectibleType === COLLECTIBLE_TYPE_BOTH) return "items";
  return "cards";
}

export function formatCollectionQuantitySummary(
  tree,
  coverage,
  quantities,
  defaultQuantity = DEFAULT_MANUAL_QUANTITY,
  collectibleType = COLLECTIBLE_TYPE_CARDS,
) {
  return `${formatQuantitySummary(
    getCollectionQuantityStats(tree, coverage, quantities, defaultQuantity),
  )} ${formatCollectionQuantityNoun(collectibleType)}`;
}

function inferGroupCoverageFromQuantities(group, quantities) {
  const values = group.skus.map((sku) => {
    const raw = quantities[sku.skuId];
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? Math.max(0, Math.floor(parsed)) : 0;
  });

  if (values.every((value) => value === 0)) {
    return "none";
  }
  if (values.every((value) => value === 1)) {
    return "all";
  }
  return "some";
}

/**
 * Build coverage + per-SKU quantity map from saved collection entries (for visual bulk editor).
 * @param {Array<{ skuId?: string, cardId?: string, finish?: string, quantity?: number }>} [entries]
 * @param {typeof gettingStartedTree} [tree]
 */
export function deriveReviewStateFromEntries(entries = [], tree = gettingStartedTree) {
  const qtyBySku = new Map();
  for (const entry of entries) {
    const skuKey = resolveCollectionEntrySkuId(entry);
    if (!skuKey) continue;
    const quantity = ownedQuantityFromEntry(entry);
    qtyBySku.set(skuKey, (qtyBySku.get(skuKey) ?? 0) + quantity);
  }

  const quantities = {};
  const coverage = {};

  for (const section of tree) {
    for (const group of section.children) {
      for (const sku of group.skus) {
        const skuKey = String(sku.skuId).trim().toUpperCase();
        quantities[sku.skuId] = String(qtyBySku.get(skuKey) ?? 0);
      }
      coverage[group.id] = inferGroupCoverageFromQuantities(group, quantities);
    }
  }

  return { coverage, quantities };
}

/**
 * Merge Firestore-derived review state into the current UI, preserving groups the
 * collector scoped or explicitly set to None this session.
 */
export function mergeReviewStateFromEntries(
  entries,
  tree,
  currentCoverage,
  currentQuantities,
  preservedGroupIds = new Set(),
) {
  const seeded = deriveReviewStateFromEntries(entries, tree);
  const coverage = { ...currentCoverage };
  const quantities = { ...currentQuantities };

  for (const section of tree) {
    for (const group of section.children) {
      if (preservedGroupIds.has(group.id)) {
        continue;
      }
      coverage[group.id] = seeded.coverage[group.id];
      for (const sku of group.skus) {
        quantities[sku.skuId] = seeded.quantities[sku.skuId];
      }
    }
  }

  return { coverage, quantities };
}

/** True when coverage/quantities match what Firestore entries imply for this review tree. */
export function isManualReviewSyncedWithEntries(entries, tree, coverage, quantities) {
  const expected = deriveReviewStateFromEntries(entries ?? [], tree);

  for (const section of tree) {
    for (const group of section.children) {
      if (coverage[group.id] !== expected.coverage[group.id]) {
        return false;
      }
      for (const sku of group.skus) {
        const now = String(quantities[sku.skuId] ?? "0");
        const want = String(expected.quantities[sku.skuId] ?? "0");
        if (now !== want) {
          return false;
        }
      }
    }
  }

  return true;
}

/**
 * Absolute desired quantities for pending-picks storage (signed-out Getting Started saves).
 *
 * @param {Record<string, string>} coverage
 * @param {Record<string, number>} quantities
 * @param {typeof gettingStartedTree} [tree]
 * @returns {Record<string, number>}
 */
export function buildGettingStartedPickQuantities(coverage, quantities, tree = gettingStartedTree) {
  /** @type {Record<string, number>} */
  const picks = {};
  for (const row of buildCollectionRows(coverage, quantities, DEFAULT_MANUAL_QUANTITY, tree)) {
    const qty = Number(row.quantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      continue;
    }
    const skuKey = String(row.skuId).trim().toUpperCase();
    if (!skuKey) continue;
    picks[skuKey] = Math.max(picks[skuKey] ?? 0, Math.floor(qty));
  }
  return picks;
}

export function buildCollectionRows(
  coverage,
  quantities,
  defaultQuantity = DEFAULT_MANUAL_QUANTITY,
  tree = gettingStartedTree,
) {
  return tree.flatMap((section) =>
    section.children.flatMap((group) => {
      const status = coverage[group.id];
      return group.skus.map((sku, index) => ({
        skuId: sku.skuId,
        quantity: String(resolveSkuQuantity(sku.skuId, status, quantities, defaultQuantity)),
        __lineNumber: index + 2,
      }));
    }),
  );
}

/**
 * Visual bulk editor save rows: only SKUs whose effective quantity changed since the modal opened.
 * Untouched rows are omitted so a stale open-time seed cannot delete or zero live collection docs.
 */
export function buildSessionChangedCollectionRows(
  coverage,
  quantities,
  sessionBaseline,
  tree = gettingStartedTree,
  defaultQuantity = DEFAULT_MANUAL_QUANTITY,
) {
  const baseCoverage = sessionBaseline?.coverage ?? {};
  const baseQuantities = sessionBaseline?.quantities ?? {};

  return buildCollectionRows(coverage, quantities, defaultQuantity, tree).filter((row) => {
    const group = findReviewGroupForSku(row.skuId, tree);
    if (!group) {
      return false;
    }
    const statusNow = coverage[group.id];
    const statusBase = baseCoverage[group.id];
    const qtyNow = resolveSkuQuantity(row.skuId, statusNow, quantities, defaultQuantity);
    const qtyBase = resolveSkuQuantity(row.skuId, statusBase, baseQuantities, defaultQuantity);
    return qtyNow !== qtyBase;
  });
}

function findReviewGroupForSku(skuId, tree = gettingStartedTree) {
  const skuKey = String(skuId).trim().toUpperCase();
  for (const section of tree) {
    for (const group of section.children) {
      if (group.skus.some((sku) => String(sku.skuId).trim().toUpperCase() === skuKey)) {
        return group;
      }
    }
  }
  return null;
}

/**
 * Getting Started save rows: only net-new or higher quantities. Never emits zero or lower
 * quantities, so applyBulkCollectionUpdate cannot delete or zero existing collection docs.
 */
export function buildGettingStartedNonDestructiveSaveRows(
  coverage,
  quantities,
  tree,
  existingEntries = [],
) {
  const ownedBySku = groupCollectionEntriesBySku(existingEntries);
  const rows = buildCollectionRows(coverage, quantities, DEFAULT_MANUAL_QUANTITY, tree);

  return rows.filter((row) => {
    const quantity = Number(row.quantity);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      return false;
    }
    const skuKey = String(row.skuId).trim().toUpperCase();
    const owned = ownedBySku.get(skuKey)?.quantity ?? 0;
    return quantity > owned;
  });
}

/** Signed-in owner with collection hook status === 'ready' (independent of review UI hydration). */
export function isCollectionConfirmedLoadedForOwner({ ownerUid, collectionReady }) {
  return Boolean(ownerUid && collectionReady);
}

/**
 * Manual review save: non-destructive adds, plus zero rows only for groups the user
 * explicitly set to None once collection is confirmed loaded (resolved SKUs with owned qty > 0).
 */
export function buildGettingStartedManualReviewSaveRows(
  coverage,
  quantities,
  tree,
  existingEntries = [],
  { explicitZeroGroupIds = new Set(), collectionConfirmedLoaded = false } = {},
) {
  const rows = buildGettingStartedNonDestructiveSaveRows(
    coverage,
    quantities,
    tree,
    existingEntries,
  );

  if (!collectionConfirmedLoaded || explicitZeroGroupIds.size === 0) {
    return rows;
  }

  const ownedBySku = groupCollectionEntriesBySku(existingEntries);
  const candidates = buildCollectionRows(coverage, quantities, DEFAULT_MANUAL_QUANTITY, tree);
  const rowBySku = new Map(rows.map((row) => [String(row.skuId).trim().toUpperCase(), row]));

  for (const row of candidates) {
    const quantity = Number(row.quantity);
    if (!Number.isFinite(quantity) || quantity !== 0) {
      continue;
    }
    const group = findReviewGroupForSku(row.skuId, tree);
    if (!group || !explicitZeroGroupIds.has(group.id)) {
      continue;
    }
    const skuKey = String(row.skuId).trim().toUpperCase();
    const owned = ownedBySku.get(skuKey)?.quantity ?? 0;
    if (owned <= 0) {
      continue;
    }
    if (!rowBySku.has(skuKey)) {
      rowBySku.set(skuKey, row);
    }
  }

  return [...rowBySku.values()];
}

/** @deprecated Use buildGettingStartedNonDestructiveSaveRows for Getting Started saves. */
export function buildGettingStartedSaveRows(
  coverage,
  quantities,
  tree,
  { explicitZeroGroupIds = new Set(), sessionScopedGroupIds = new Set() } = {},
) {
  const rows = buildCollectionRows(coverage, quantities, DEFAULT_MANUAL_QUANTITY, tree);

  return rows.filter((row) => {
    const quantity = Number(row.quantity);
    if (Number.isFinite(quantity) && quantity > 0) {
      return true;
    }

    const skuId = row.skuId;

    const group = findReviewGroupForSku(skuId, tree);
    if (!group) {
      return false;
    }

    if (explicitZeroGroupIds.has(group.id) || sessionScopedGroupIds.has(group.id)) {
      return true;
    }

    return false;
  });
}
