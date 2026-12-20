import type { TradeFlag } from "../types/trade";

export type SkuOverlay = {
  quantity?: number;
  tradeFlag?: TradeFlag | null;
};

export type CollectionOverlay = Record<string, SkuOverlay>;

export function mergeOverlayIntoOwned(
  serverOwned: Record<string, number>,
  serverFlags: Record<string, TradeFlag | string | null | undefined>,
  overlay: CollectionOverlay,
): { ownedBySkuId: Record<string, number>; tradeFlagBySkuId: Record<string, TradeFlag | null> } {
  const ownedBySkuId = { ...serverOwned };
  const tradeFlagBySkuId: Record<string, TradeFlag | null> = {};

  for (const [sku, flag] of Object.entries(serverFlags)) {
    tradeFlagBySkuId[sku] = (flag === "iso" || flag === "uft" ? flag : null) as TradeFlag | null;
  }

  for (const [skuId, patch] of Object.entries(overlay)) {
    if (patch.quantity != null) {
      ownedBySkuId[skuId] = Math.max(0, Math.floor(patch.quantity));
    }
    if (patch.tradeFlag !== undefined) {
      tradeFlagBySkuId[skuId] = patch.tradeFlag;
    }
  }

  return { ownedBySkuId, tradeFlagBySkuId };
}

export function snapshotOwned(
  ownedBySkuId: Record<string, number>,
  skuId: string,
  tradeFlagBySkuId: Record<string, TradeFlag | null>,
): SkuOverlay {
  return {
    quantity: ownedBySkuId[skuId] ?? 0,
    tradeFlag: tradeFlagBySkuId[skuId] ?? null,
  };
}
