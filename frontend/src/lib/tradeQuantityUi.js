import {
  getTradeableCount,
  hasStoredTradeQuantity,
  isSkuOfferedForTrade,
  readEffectiveTradeQuantity,
} from "./tradeableCount.js";
import { normalizeTradeFlag, TRADE_FLAG_ISO, TRADE_FLAG_UFT, tradeFlagLabel } from "./tradeFlag.js";
import { DEFAULT_MATCH_KEEP_BY_LANE } from "./userPreferences.js";

function entryOwned(entry) {
  if (typeof entry?.quantity === "number" && Number.isFinite(entry.quantity)) {
    return Math.max(0, Math.floor(entry.quantity));
  }
  return 0;
}

export function matchKeepPrefs(matchKeep) {
  return { matchKeep: matchKeep ?? DEFAULT_MATCH_KEEP_BY_LANE };
}

export function automaticTradeCountForEntry(entry, matchKeep) {
  const owned = entryOwned(entry);
  return getTradeableCount(
    {
      owned,
      tradeFlag: entry?.tradeFlag,
      skuId: entry?.skuId,
    },
    matchKeepPrefs(matchKeep),
    { keepMode: "relaxed" },
  );
}

export function storedTradeQuantityForEntry(entry) {
  if (!hasStoredTradeQuantity(entry)) {
    return undefined;
  }
  const owned = entryOwned(entry);
  return readEffectiveTradeQuantity(entry, owned);
}

export function isCustomTradeQuantity(entry) {
  return hasStoredTradeQuantity(entry);
}

/** Tag label for collection rows and browse surfaces. */
export function tradeFlagTagLabel(entry, matchKeep, { inOwnCollection = false } = {}) {
  const flag = normalizeTradeFlag(entry?.tradeFlag);
  const owned = entryOwned(entry);
  const explicit = storedTradeQuantityForEntry(entry);

  if (flag === TRADE_FLAG_ISO) {
    return tradeFlagLabel(flag);
  }

  if (explicit !== undefined) {
    if (explicit === 0) {
      return inOwnCollection ? "Not for trade" : "";
    }
    if (explicit > 1) {
      return `UFT ×${explicit}`;
    }
    return "UFT";
  }

  if (flag === TRADE_FLAG_UFT) {
    return tradeFlagLabel(flag);
  }

  const auto = automaticTradeCountForEntry(entry, matchKeep);
  if (auto > 1) {
    return `UFT ×${auto}`;
  }
  if (auto === 1 && flag === TRADE_FLAG_UFT) {
    return "UFT";
  }
  return tradeFlagLabel(flag);
}

export function buildTradeQuantityExpectedSnapshot(entry) {
  const owned = entryOwned(entry);
  const explicit = storedTradeQuantityForEntry(entry);
  return {
    quantity: owned,
    tradeFlag: normalizeTradeFlag(entry?.tradeFlag),
    hasExplicitTradeQuantity: hasStoredTradeQuantity(entry),
    explicitTradeQuantity: explicit,
  };
}
