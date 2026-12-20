import { getSkuRecord } from "../data/collectibles";
import { parseIsoSkuField, parseUftSkuField } from "../lib/shareListEncoding";

function formatUftLine({ skuId, quantity }: { skuId: string; quantity: number }) {
  const sku = getSkuRecord(skuId);
  const label = sku?.card?.displayName || sku?.card?.title || skuId;
  if (quantity > 1) {
    return `${label} (×${quantity})`;
  }
  return label;
}

function formatIsoLine(skuId: string) {
  const sku = getSkuRecord(skuId);
  return sku?.card?.displayName || sku?.card?.title || skuId;
}

export function formatPublicShareLists(share: { iso?: string; uft?: string }) {
  const isoIds = parseIsoSkuField(share?.iso);
  const uftRows = parseUftSkuField(share?.uft);
  const iso = isoIds.map(formatIsoLine);
  const uft = uftRows
    .filter((row) => row.skuId && Number.isFinite(row.quantity))
    .map((row) => formatUftLine({ skuId: row.skuId, quantity: row.quantity }));
  return { iso, uft };
}
