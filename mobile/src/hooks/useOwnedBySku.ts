import { useMemo } from "react";
import {
  ownedQuantityFromEntry,
  resolveCollectionEntrySkuId,
} from "../lib/collectionEntrySku";
import { buildTradeFlagBySkuId } from "../lib/tradeFlag";
import type { CollectionEntry } from "../types/collection";

export function useOwnedBySku(entries: CollectionEntry[]) {
  return useMemo(() => {
    const ownedBySkuId: Record<string, number> = {};
    for (const entry of entries) {
      const skuId = resolveCollectionEntrySkuId(entry);
      if (!skuId) continue;
      const qty = ownedQuantityFromEntry(entry);
      ownedBySkuId[skuId] = (ownedBySkuId[skuId] ?? 0) + qty;
    }
    const tradeFlagBySkuId = buildTradeFlagBySkuId(entries);
    return { ownedBySkuId, tradeFlagBySkuId };
  }, [entries]);
}