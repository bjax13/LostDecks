// @ts-nocheck
import {
  collectionProgressTargets,
  datasetMeta,
  getCollectibleRecord,
  getSkuRecord,
} from "../data/collectibles";
import { ownedQuantityFromEntry, resolveCollectionEntrySkuId } from "../lib/collectionEntrySku";
import { entryMatchesTradeStatus, normalizeTradeFlag } from "../lib/tradeFlag";
import { categoryLabels } from "./constants";

export function decorateCollectionEntries(entries) {
  return entries
    .map((entry) => {
      const skuId = entry.skuId ?? resolveCollectionEntrySkuId(entry);
      if (!skuId) return null;
      const skuInfo = getSkuRecord(skuId);
      const cardInfo = skuInfo?.card ?? null;
      const quantity = ownedQuantityFromEntry(entry);
      if (quantity <= 0 && !normalizeTradeFlag(entry.tradeFlag)) return null;

      return {
        ...entry,
        skuId,
        quantity,
        finish: skuInfo?.finish ?? null,
        cardId: cardInfo?.id ?? skuInfo?.cardId ?? null,
        collectibleType: cardInfo?.collectibleType ?? null,
        displayName: cardInfo?.displayName ?? skuId,
        category: cardInfo?.category ?? null,
        categoryLabel: cardInfo?.category
          ? (categoryLabels[cardInfo.category] ?? cardInfo.category)
          : "—",
        storyTitle: cardInfo?.storyTitle ?? null,
        storyCode: cardInfo?.story ?? null,
        tradeFlag: normalizeTradeFlag(entry.tradeFlag),
      };
    })
    .filter(Boolean);
}

export function buildCollectionSummary(decoratedEntries) {
  const uniqueCardIds = new Set();
  const uniquePinIds = new Set();
  const uniqueSkuIds = new Set();
  const finishCounts = {};
  const categoryCounts = {};
  let totalQuantity = 0;
  let isoCount = 0;
  let uftCount = 0;

  const storyProgress = collectionProgressTargets.stories.reduce((acc, story) => {
    acc[story.code] = {
      storyCards: new Set(),
      storyDunSkus: new Set(),
      storyFoilSkus: new Set(),
      nonsenseDunSkus: new Set(),
      nonsenseFoilSkus: new Set(),
    };
    return acc;
  }, {});

  const heraldProgress = { dunSkus: new Set(), foilSkus: new Set() };
  const pinProgress = { skus: new Set() };

  decoratedEntries.forEach((entry) => {
    const flag = normalizeTradeFlag(entry.tradeFlag);
    if (flag === "iso") isoCount += 1;
    if (flag === "uft") uftCount += 1;

    if (entry.quantity <= 0) return;

    totalQuantity += entry.quantity;
    const isPin = entry.collectibleType === "pin" || entry.category === "pin";

    if (entry.cardId && !isPin) uniqueCardIds.add(entry.cardId);
    if (entry.cardId && isPin) uniquePinIds.add(entry.cardId);
    if (entry.skuId) uniqueSkuIds.add(entry.skuId);
    if (entry.finish)
      finishCounts[entry.finish] = (finishCounts[entry.finish] ?? 0) + entry.quantity;
    if (entry.category)
      categoryCounts[entry.category] = (categoryCounts[entry.category] ?? 0) + entry.quantity;

    const normalizedFinish = entry.finish ? entry.finish.toUpperCase() : null;
    const storySet = entry.storyCode ? storyProgress[entry.storyCode] : null;
    const finishIdentifier = entry.skuId ?? null;

    if (isPin && finishIdentifier) pinProgress.skus.add(finishIdentifier);
    else if (entry.category === "story" && storySet) {
      if (entry.cardId) storySet.storyCards.add(entry.cardId);
      if (normalizedFinish === "DUN" && finishIdentifier)
        storySet.storyDunSkus.add(finishIdentifier);
      else if (normalizedFinish === "FOIL" && finishIdentifier)
        storySet.storyFoilSkus.add(finishIdentifier);
    } else if (entry.category === "nonsense" && storySet) {
      if (normalizedFinish === "DUN" && finishIdentifier)
        storySet.nonsenseDunSkus.add(finishIdentifier);
      else if (normalizedFinish === "FOIL" && finishIdentifier)
        storySet.nonsenseFoilSkus.add(finishIdentifier);
    } else if (entry.category === "herald" && normalizedFinish && finishIdentifier) {
      if (normalizedFinish === "DUN") heraldProgress.dunSkus.add(finishIdentifier);
      else if (normalizedFinish === "FOIL") heraldProgress.foilSkus.add(finishIdentifier);
    }
  });

  const completionRate = datasetMeta?.totalUniqueCards
    ? Math.min(1, uniqueCardIds.size / datasetMeta.totalUniqueCards)
    : 0;

  const mapBreakdown = (ownedSet, total) => ({
    owned: ownedSet.size,
    total,
    percent: total > 0 ? Math.min(100, Math.round((ownedSet.size / total) * 100)) : 0,
  });

  const storyBreakdowns = collectionProgressTargets.stories.map((story) => {
    const owned = storyProgress[story.code];
    const totals = story.totals;
    const items = [
      {
        key: "storyCards",
        label: "Story cards",
        ...mapBreakdown(owned.storyCards, totals.storyCards),
      },
      {
        key: "storyDunSkus",
        label: "Dun finish",
        ...mapBreakdown(owned.storyDunSkus, totals.storyDunSkus),
      },
      {
        key: "storyFoilSkus",
        label: "Foil finish",
        ...mapBreakdown(owned.storyFoilSkus, totals.storyFoilSkus),
      },
      {
        key: "nonsenseDunSkus",
        label: "Nonsense",
        ...mapBreakdown(owned.nonsenseDunSkus, totals.nonsenseDunSkus),
      },
      {
        key: "nonsenseFoilSkus",
        label: "Nonsense foil",
        ...mapBreakdown(owned.nonsenseFoilSkus, totals.nonsenseFoilSkus),
      },
    ];
    return { code: story.code, title: story.title, items };
  });

  const heraldTotals = collectionProgressTargets.heralds.totals ?? { dunSkus: 0, foilSkus: 0 };
  const heraldBreakdown = [
    {
      key: "dunSkus",
      label: "Herald dun",
      ...mapBreakdown(heraldProgress.dunSkus, heraldTotals.dunSkus),
    },
    {
      key: "foilSkus",
      label: "Herald foil",
      ...mapBreakdown(heraldProgress.foilSkus, heraldTotals.foilSkus),
    },
  ];

  const pinTotals = collectionProgressTargets.pins?.totals ?? { skus: 0 };
  const pinBreakdown = [
    { key: "skus", label: "Pins owned", ...mapBreakdown(pinProgress.skus, pinTotals.skus) },
  ];

  return {
    uniqueCardCount: uniqueCardIds.size,
    uniquePinCount: uniquePinIds.size,
    uniqueSkuCount: uniqueSkuIds.size,
    totalQuantity,
    isoCount,
    uftCount,
    finishCounts,
    categoryCounts,
    completionRate,
    progressBreakdowns: { stories: storyBreakdowns, heralds: heraldBreakdown, pins: pinBreakdown },
  };
}

export function summarizeRawCollectionEntries(entries) {
  return buildCollectionSummary(decorateCollectionEntries(entries ?? []));
}

/** Aggregate stash list rows by collectible id (sum owned qty across finishes). */
export function buildStashRowsFromEntries(decoratedEntries, tradeFilter = "all") {
  const filtered = (decoratedEntries ?? []).filter((entry) =>
    entryMatchesTradeStatus(entry.tradeFlag, tradeFilter),
  );
  const byCollectible = new Map();
  for (const entry of filtered) {
    const card = getCollectibleRecord(entry.cardId ?? "");
    const id = card?.id ?? entry.cardId;
    if (!id) continue;
    const ownedQty = ownedQuantityFromEntry(entry);
    const existing = byCollectible.get(id);
    if (!existing) {
      byCollectible.set(id, { id, owned: ownedQty, flag: entry.tradeFlag, card });
    } else {
      existing.owned += ownedQty;
      if (entry.tradeFlag === "iso") existing.flag = "iso";
      else if (entry.tradeFlag && !existing.flag) existing.flag = entry.tradeFlag;
    }
  }
  return [...byCollectible.values()].sort((a, b) => a.id.localeCompare(b.id));
}
