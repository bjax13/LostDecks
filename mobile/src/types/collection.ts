import type { TradeFlag } from "./trade";

export type CollectionEntry = {
  id: string;
  ownerUid: string;
  skuId?: string;
  cardId?: string;
  finish?: string;
  quantity?: number;
  count?: number;
  notes?: string;
  tradeFlag?: TradeFlag | string | null;
  tradeQuantity?: number;
  updatedAt?: unknown;
};

export type UserCollectionStatus = "idle" | "loading" | "ready" | "error";
