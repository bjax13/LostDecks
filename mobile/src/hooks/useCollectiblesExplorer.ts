import { useCallback, useMemo, useRef, useState } from "react";
import { compareCollectibles } from "../collectibles/compareCollectibles";
import { defaultSort } from "../collectibles/constants";
import { collectibleMatchesSearchTerm } from "../collectibles/matchesSearch";
import {
  collectiblesIndex,
  datasetMeta,
  datasetStories,
  pinSeriesOptions,
  resolveSkuId,
} from "../data/collectibles";
import { entryMatchesTradeStatus, normalizeTradeFlag } from "../lib/tradeFlag";
import type { CollectibleRecord } from "../types/collectible";

const allCollectibles = collectiblesIndex as CollectibleRecord[];

function pinSeriesMatches(collectible: CollectibleRecord, seriesFilter: string) {
  const series = collectible.series ?? collectible.storyTitle;
  return series === seriesFilter;
}

function collectibleTradeFlags(
  collectible: CollectibleRecord,
  tradeFlagBySkuId: Record<string, string | null | undefined>,
) {
  const finishes = collectible?.finishes ?? [];
  const skuIds = finishes.length
    ? finishes.map((finish) => resolveSkuId(collectible as never, finish as never))
    : [resolveSkuId(collectible as never, null)];
  return skuIds.map((skuId) => normalizeTradeFlag(tradeFlagBySkuId?.[skuId ?? ""])).filter(Boolean);
}

export function useCollectiblesExplorer({
  initialCategoryFilter = "all",
  tradeFlagBySkuId = {},
}: {
  initialCategoryFilter?: string;
  tradeFlagBySkuId?: Record<string, string | null | undefined>;
} = {}) {
  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilterState] = useState(initialCategoryFilter);
  const [storyFilter, setStoryFilter] = useState("all");
  const [rarityFilter, setRarityFilter] = useState("all");
  const [tradeStatusFilter, setTradeStatusFilter] = useState("all");
  const [sortField, setSortField] = useState(defaultSort.field);
  const [sortDirection, setSortDirection] = useState(defaultSort.direction);

  const rarityOptions = useMemo(() => {
    const rarities = new Set<string>();
    allCollectibles.forEach((c) => {
      if (c.rarity) rarities.add(c.rarity);
    });
    return Array.from(rarities).sort();
  }, []);

  const isPinSubCategory = categoryFilter === "pin";
  const subCategoryDisabled = categoryFilter === "herald";

  const stories = useMemo(() => {
    if (categoryFilter === "pin") return pinSeriesOptions;
    if (categoryFilter === "herald") return [];
    if (categoryFilter === "all") {
      const seen = new Set<string>();
      const combined: { code: string; title: string }[] = [];
      for (const story of datasetStories) {
        seen.add(story.code);
        combined.push(story);
      }
      for (const series of pinSeriesOptions) {
        if (seen.has(series.code)) continue;
        seen.add(series.code);
        combined.push(series);
      }
      return combined;
    }
    return datasetStories;
  }, [categoryFilter]);

  const categoryRef = useRef(categoryFilter);
  categoryRef.current = categoryFilter;

  const setCategoryFilter = useCallback((nextCategory: string) => {
    if (categoryRef.current === nextCategory) return;
    categoryRef.current = nextCategory;
    setCategoryFilterState(nextCategory);
    setStoryFilter("all");
    if (nextCategory === "pin") {
      setRarityFilter("all");
      setSortField((current) => (current === "rarity" ? defaultSort.field : current));
    }
  }, []);

  const filteredCollectibles = useMemo(() => {
    const term = searchTerm.trim();

    let items = allCollectibles.filter((c) => {
      if (categoryFilter !== "all" && c.category !== categoryFilter) return false;
      if (!subCategoryDisabled && storyFilter !== "all") {
        if (storyFilter === "heralds") {
          if (c.category !== "herald") return false;
        } else if (c.category === "pin") {
          if (!pinSeriesMatches(c, storyFilter)) return false;
        } else if (c.story !== storyFilter) {
          return false;
        }
      }
      if (!isPinSubCategory && rarityFilter !== "all") {
        if (rarityFilter === "none") {
          if (c.rarity) return false;
        } else if (!c.rarity || c.rarity !== rarityFilter) {
          return false;
        }
      }
      if (
        tradeStatusFilter !== "all" &&
        !collectibleTradeFlags(c, tradeFlagBySkuId).some((flag) =>
          entryMatchesTradeStatus(flag, tradeStatusFilter),
        )
      ) {
        return false;
      }
      return collectibleMatchesSearchTerm(c, term);
    });

    items = items.sort((a, b) => compareCollectibles(a, b, sortField, sortDirection));

    return items;
  }, [
    searchTerm,
    categoryFilter,
    storyFilter,
    rarityFilter,
    tradeStatusFilter,
    tradeFlagBySkuId,
    sortField,
    sortDirection,
    isPinSubCategory,
    subCategoryDisabled,
  ]);

  const resetFilters = useCallback(() => {
    setSearchTerm("");
    categoryRef.current = "all";
    setCategoryFilterState("all");
    setStoryFilter("all");
    setRarityFilter("all");
    setTradeStatusFilter("all");
    setSortField(defaultSort.field);
    setSortDirection(defaultSort.direction);
  }, []);

  return {
    collectibles: filteredCollectibles,
    totalCollectibles: allCollectibles.length,
    datasetMeta,
    rarityOptions,
    stories,
    isPinSubCategory,
    subCategoryDisabled,
    searchTerm,
    setSearchTerm,
    categoryFilter,
    setCategoryFilter,
    storyFilter,
    setStoryFilter,
    rarityFilter,
    setRarityFilter,
    tradeStatusFilter,
    setTradeStatusFilter,
    sortField,
    setSortField,
    sortDirection,
    setSortDirection,
    resetFilters,
  };
}
