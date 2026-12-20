import { SITE_NAME } from "../brand.js";
import { getCollectibleRecord, getSkuRecord } from "../data/collectibles.js";
import { collectibleDetailPath } from "../lib/collectibleDetailPath.js";
import { absoluteUrl } from "./siteMeta.js";

function formatFinishLabel(finish) {
  if (!finish || typeof finish !== "string") {
    return "";
  }
  const lower = finish.toLowerCase();
  return `${lower.charAt(0).toUpperCase()}${lower.slice(1)}`;
}

export function buildCollectibleDetailMeta(collectibleId, skuId) {
  const card = collectibleId ? getCollectibleRecord(collectibleId) : null;
  const skuRecord = skuId ? getSkuRecord(skuId) : null;

  if (!card) {
    return {
      title: `Collectible not found · ${SITE_NAME}`,
      description: "This collectible is not in the ShardStash catalog.",
      pathname: collectibleDetailPath(collectibleId, skuId) ?? "/collectibles",
    };
  }

  const finish = skuRecord?.finish ?? null;
  const finishLabel = finish ? formatFinishLabel(finish) : "";
  const finishPhrase = finishLabel ? ` ${finishLabel}` : "";
  const pathname =
    collectibleDetailPath(collectibleId, skuId ?? skuRecord?.skuId ?? null) ??
    `/collectibles/${collectibleId}`;

  const title = finishLabel
    ? `${card.displayName} · ${finishLabel} · ${card.setName} · ${SITE_NAME}`
    : `${card.displayName} · ${card.setName} · ${SITE_NAME}`;

  const description = `Browse${finishPhrase} ${card.displayName} from ${card.setName} on ShardStash. Track your collection and find collectors to trade with.`;

  return {
    title,
    description,
    pathname,
    url: absoluteUrl(pathname),
  };
}
