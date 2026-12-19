import * as Haptics from "expo-haptics";
import { useCallback, useState } from "react";
import type { CollectionOverlay } from "../collection/optimistic";
import { snapshotOwned } from "../collection/optimistic";
import type { CollectibleRecord } from "../types/collectible";
import type { TradeFlag } from "../types/trade";
import type { User } from "firebase/auth";
import { resolveSkuId } from "../data/collectibles";
import {
  addToCollection,
  decrementFromCollection,
  setCollectionTradeFlag,
} from "../services/collectionMutations";
import { useOwnedBySku } from "./useOwnedBySku";
import type { CollectionEntry } from "../types/collection";
import { mergeOverlayIntoOwned } from "../collection/optimistic";

export function useCollectionActions(
  user: User | null | undefined,
  entries: CollectionEntry[],
) {
  const server = useOwnedBySku(entries);
  const [overlay, setOverlay] = useState<CollectionOverlay>({});
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [busySku, setBusySku] = useState<string | null>(null);

  const merged = mergeOverlayIntoOwned(server.ownedBySkuId, server.tradeFlagBySkuId, overlay);

  const clearError = useCallback(() => setErrorBanner(null), []);

  const runWithOptimistic = useCallback(
    async (
      skuId: string,
      applyPatch: (prev: CollectionOverlay) => CollectionOverlay,
      operation: () => Promise<unknown>,
    ) => {
      if (!user) {
        setErrorBanner("Sign in to update your stash.");
        return;
      }
      const before = snapshotOwned(merged.ownedBySkuId, skuId, merged.tradeFlagBySkuId);
      setOverlay(applyPatch);
      setBusySku(skuId);
      setErrorBanner(null);
      try {
        await operation();
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        setOverlay((o) => {
          const next = { ...o };
          delete next[skuId];
          return next;
        });
      } catch (err) {
        setOverlay((o) => ({ ...o, [skuId]: before }));
        setErrorBanner((err as Error).message ?? "Could not save changes.");
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      } finally {
        setBusySku(null);
      }
    },
    [user, merged.ownedBySkuId, merged.tradeFlagBySkuId],
  );

  const addOne = useCallback(
    (card: CollectibleRecord, finish: string | null) => {
      const skuId = resolveSkuId(card as never, finish as never) ?? "";
      if (!skuId) return;
      const current = merged.ownedBySkuId[skuId] ?? 0;
      return runWithOptimistic(
        skuId,
        (o) => ({ ...o, [skuId]: { ...o[skuId], quantity: current + 1 } }),
        () => addToCollection(user!, { card, finish }),
      );
    },
    [merged.ownedBySkuId, runWithOptimistic, user],
  );

  const removeOne = useCallback(
    (card: CollectibleRecord, finish: string | null) => {
      const skuId = resolveSkuId(card as never, finish as never) ?? "";
      if (!skuId) return;
      const current = merged.ownedBySkuId[skuId] ?? 0;
      return runWithOptimistic(
        skuId,
        (o) => ({ ...o, [skuId]: { ...o[skuId], quantity: Math.max(0, current - 1) } }),
        () => decrementFromCollection(user!, { card, finish }),
      );
    },
    [merged.ownedBySkuId, runWithOptimistic, user],
  );

  const toggleFlag = useCallback(
    (card: CollectibleRecord, finish: string | null, flag: TradeFlag) => {
      const skuId = resolveSkuId(card as never, finish as never) ?? "";
      if (!skuId) return;
      const current = merged.tradeFlagBySkuId[skuId] ?? null;
      const next = current === flag ? null : flag;
      return runWithOptimistic(
        skuId,
        (o) => ({ ...o, [skuId]: { ...o[skuId], tradeFlag: next } }),
        () => setCollectionTradeFlag(user!, { card, finish, tradeFlag: next }),
      );
    },
    [merged.tradeFlagBySkuId, runWithOptimistic, user],
  );

  return {
    ...merged,
    busySku,
    errorBanner,
    clearError,
    addOne,
    removeOne,
    toggleFlag,
  };
}