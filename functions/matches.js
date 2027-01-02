"use strict";

const {
  aggregateSkuTradeEntryFromDocs,
  collectionDocIncludedInSkuAggregation,
  getTradeableCount,
  hasStoredTradeQuantity,
  isSkuOfferedForTrade,
  shouldAttachUftTag,
} = require("./tradeableCount");

const MATCH_CONTACT_SHARING = Object.freeze({
  NONE: "none",
  TRUE_EMAIL: "trueEmail",
  TRADING_EMAIL: "tradingEmail",
  DISCORD: "discord",
});

const DEFAULT_DISCORD_CHANNEL = "Sanderson Collectors Guild";
const DEFAULT_MATCH_PAGE_SIZE = 20;
const MAX_MATCH_PAGE_SIZE = 50;

const MATCH_LANE_IDS = Object.freeze(["dun", "foil", "pins"]);
const DEFAULT_MATCH_LANES = Object.freeze({
  dun: true,
  foil: true,
  pins: true,
});
const DEFAULT_MATCH_KEEP = 1;
const MIN_MATCH_KEEP = 1;
const MAX_MATCH_KEEP = 3;
const DEFAULT_MATCH_KEEP_BY_LANE = Object.freeze({
  dun: DEFAULT_MATCH_KEEP,
  foil: DEFAULT_MATCH_KEEP,
  pins: DEFAULT_MATCH_KEEP,
});
const DEFAULT_PILE_ITEM_LIMIT = 100;

function normalizeQuantity(value) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return 0;
  }
  return Math.max(0, Math.floor(value));
}

function normalizeTradeFlag(value) {
  return value === "iso" || value === "uft" ? value : null;
}

function ensureSkuMap(byUser, ownerUid) {
  let skuMap = byUser.get(ownerUid);
  if (!skuMap) {
    skuMap = new Map();
    byUser.set(ownerUid, skuMap);
  }
  return skuMap;
}

function buildUserSkuTotals(collectionDocs) {
  const userSkuTotals = new Map();

  for (const entry of collectionDocs) {
    const ownerUid = typeof entry?.ownerUid === "string" ? entry.ownerUid.trim() : "";
    const skuId = typeof entry?.skuId === "string" ? entry.skuId.trim() : "";
    if (!ownerUid || !skuId) {
      continue;
    }

    const quantity = normalizeQuantity(entry.quantity);
    const tradeFlag = normalizeTradeFlag(entry?.tradeFlag);
    if (quantity <= 0 && !tradeFlag) {
      continue;
    }

    const skuTotals = ensureSkuMap(userSkuTotals, ownerUid);
    skuTotals.set(skuId, (skuTotals.get(skuId) || 0) + quantity);
  }

  return userSkuTotals;
}

function buildUserSkuFlags(collectionDocs) {
  const userSkuFlags = new Map();

  for (const entry of collectionDocs) {
    const ownerUid = typeof entry?.ownerUid === "string" ? entry.ownerUid.trim() : "";
    const skuId = typeof entry?.skuId === "string" ? entry.skuId.trim() : "";
    const tradeFlag = normalizeTradeFlag(entry?.tradeFlag);
    if (!ownerUid || !skuId || !tradeFlag) {
      continue;
    }

    ensureSkuMap(userSkuFlags, ownerUid).set(skuId, tradeFlag);
  }

  return userSkuFlags;
}

function buildUserSkuOfferState(collectionDocs) {
  const docsByUserSku = new Map();

  for (const entry of collectionDocs) {
    const ownerUid = typeof entry?.ownerUid === "string" ? entry.ownerUid.trim() : "";
    const skuId = typeof entry?.skuId === "string" ? entry.skuId.trim() : "";
    if (!ownerUid || !skuId) {
      continue;
    }

    if (!collectionDocIncludedInSkuAggregation(entry)) {
      continue;
    }

    const quantity = normalizeQuantity(entry.quantity);
    const bySku = ensureSkuMap(docsByUserSku, ownerUid);
    if (!bySku.has(skuId)) {
      bySku.set(skuId, []);
    }
    const docRow = {
      id: typeof entry?.id === "string" ? entry.id : "",
      ownerUid,
      skuId,
      quantity,
      tradeFlag: entry?.tradeFlag,
    };
    if (hasStoredTradeQuantity(entry)) {
      docRow.tradeQuantity = entry.tradeQuantity;
    }
    bySku.get(skuId).push(docRow);
  }

  const userSkuOfferState = new Map();
  for (const [ownerUid, bySku] of docsByUserSku.entries()) {
    const offerBySku = new Map();
    for (const [skuId, docs] of bySku.entries()) {
      offerBySku.set(skuId, aggregateSkuTradeEntryFromDocs(docs));
    }
    userSkuOfferState.set(ownerUid, offerBySku);
  }

  return userSkuOfferState;
}

function offerStateFromTotals(skuTotals) {
  const offerBySku = new Map();
  for (const [skuId, owned] of skuTotals.entries()) {
    offerBySku.set(skuId, { owned: normalizeQuantity(owned), skuId });
  }
  return offerBySku;
}

function normalizeMatchKeepCount(value) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return DEFAULT_MATCH_KEEP;
  }

  const count = Math.floor(value);
  if (count < MIN_MATCH_KEEP || count > MAX_MATCH_KEEP) {
    return DEFAULT_MATCH_KEEP;
  }

  return count;
}

function normalizeMatchKeep(value) {
  const source = value && typeof value === "object" ? value : {};
  return {
    dun: normalizeMatchKeepCount(source.dun),
    foil: normalizeMatchKeepCount(source.foil),
    pins: normalizeMatchKeepCount(source.pins),
  };
}

function buildUserMatchProfile(skuOfferState, keepByLane, skuFlags = new Map()) {
  const extras = new Set();
  const keep = normalizeMatchKeep(keepByLane);
  const prefs = { matchKeep: keep };

  for (const [skuId, entry] of skuOfferState.entries()) {
    const owned = normalizeQuantity(entry?.owned);
    const tradeFlag = skuFlags.get(skuId) || normalizeTradeFlag(entry?.tradeFlag) || null;
    const tradeEntry = { owned, tradeFlag, skuId };
    if (hasStoredTradeQuantity(entry)) {
      tradeEntry.tradeQuantity = entry.tradeQuantity;
    }
    if (isSkuOfferedForTrade(tradeEntry, prefs, { keepMode: "matches" })) {
      extras.add(skuId);
    }
  }

  return { extras };
}

function laneForSkuId(skuId) {
  if (typeof skuId !== "string" || !skuId) {
    return null;
  }

  const tokens = skuId.split("-");
  if (tokens[0] === "PIN") {
    return "pins";
  }
  if (tokens.includes("FOIL")) {
    return "foil";
  }
  if (tokens.includes("DUN")) {
    return "dun";
  }
  return null;
}

function buildPileItems(
  extras,
  ownerOfferState,
  recipientTotals,
  lane,
  senderKeep,
  recipientKeep,
  itemLimit,
  senderFlags = new Map(),
  recipientFlags = new Map(),
  senderKeepByLane = DEFAULT_MATCH_KEEP_BY_LANE,
) {
  const items = [];
  const limit =
    typeof itemLimit === "number" && Number.isFinite(itemLimit) && itemLimit > 0
      ? Math.floor(itemLimit)
      : DEFAULT_PILE_ITEM_LIMIT;
  const keep = normalizeMatchKeepCount(senderKeep);
  const needBelow = normalizeMatchKeepCount(recipientKeep);
  const senderPrefs = { matchKeep: normalizeMatchKeep(senderKeepByLane) };

  for (const skuId of extras) {
    if (laneForSkuId(skuId) !== lane) {
      continue;
    }

    const offerEntry = ownerOfferState.get(skuId) || { owned: 0 };
    const owned = normalizeQuantity(offerEntry.owned);
    const senderFlag = senderFlags.get(skuId) || normalizeTradeFlag(offerEntry?.tradeFlag) || null;
    const tradeEntry = { owned, tradeFlag: senderFlag, skuId };
    if (hasStoredTradeQuantity(offerEntry)) {
      tradeEntry.tradeQuantity = offerEntry.tradeQuantity;
    }
    const extraCount = getTradeableCount(tradeEntry, senderPrefs, { keepMode: "matches" });
    if (extraCount <= 0) {
      continue;
    }

    const recipientOwned = recipientTotals.get(skuId) || 0;
    const recipientFlag = recipientFlags.get(skuId) || null;
    const belowKeep = recipientOwned < needBelow;
    const isoNeed = recipientFlag === "iso";
    if (!belowKeep && !isoNeed) {
      continue;
    }

    const tradeFlags = [];
    if (shouldAttachUftTag(tradeEntry, senderPrefs, { keepMode: "matches" })) {
      tradeFlags.push("uft");
    }
    if (isoNeed && !belowKeep) {
      tradeFlags.push("iso");
    }

    const item = {
      skuId,
      owned,
      extras: extraCount,
    };
    if (tradeFlags.length > 0) {
      item.tradeFlags = tradeFlags;
    }
    items.push(item);
  }

  items.sort((a, b) => a.skuId.localeCompare(b.skuId));
  return items.slice(0, limit);
}

function normalizeMatchLanes(value) {
  const source = value && typeof value === "object" ? value : {};
  return {
    dun: typeof source.dun === "boolean" ? source.dun : DEFAULT_MATCH_LANES.dun,
    foil: typeof source.foil === "boolean" ? source.foil : DEFAULT_MATCH_LANES.foil,
    pins: typeof source.pins === "boolean" ? source.pins : DEFAULT_MATCH_LANES.pins,
  };
}

function isMatchLaneEnabled(lanePrefs, lane) {
  return Boolean(normalizeMatchLanes(lanePrefs)[lane]);
}

function buildLanePrefsByUserId(preferencesByUserId) {
  const lanePrefsByUserId = new Map();
  if (!preferencesByUserId) {
    return lanePrefsByUserId;
  }

  for (const [userId, preferences] of preferencesByUserId.entries()) {
    if (!userId) {
      continue;
    }
    lanePrefsByUserId.set(userId, normalizeMatchLanes(preferences?.matchLanes));
  }

  return lanePrefsByUserId;
}

function buildKeepByUserId(preferencesByUserId) {
  const keepByUserId = new Map();
  if (!preferencesByUserId) {
    return keepByUserId;
  }

  for (const [userId, preferences] of preferencesByUserId.entries()) {
    if (!userId) {
      continue;
    }
    keepByUserId.set(userId, normalizeMatchKeep(preferences?.matchKeep));
  }

  return keepByUserId;
}

function buildLanesForCounterparty({
  callerTotals,
  callerOfferState,
  callerExtras,
  otherTotals,
  otherOfferState,
  otherExtras,
  callerLanePrefs,
  otherLanePrefs,
  callerKeep,
  otherKeep,
  callerFlags = new Map(),
  otherFlags = new Map(),
  itemLimit = DEFAULT_PILE_ITEM_LIMIT,
}) {
  const lanes = [];
  const normalizedCallerKeep = normalizeMatchKeep(callerKeep);
  const normalizedOtherKeep = normalizeMatchKeep(otherKeep);

  for (const lane of MATCH_LANE_IDS) {
    if (!isMatchLaneEnabled(callerLanePrefs, lane) || !isMatchLaneEnabled(otherLanePrefs, lane)) {
      continue;
    }

    const theyCanSend = buildPileItems(
      otherExtras,
      otherOfferState,
      callerTotals,
      lane,
      normalizedOtherKeep[lane],
      normalizedCallerKeep[lane],
      itemLimit,
      otherFlags,
      callerFlags,
      normalizedOtherKeep,
    );
    const youCanSend = buildPileItems(
      callerExtras,
      callerOfferState,
      otherTotals,
      lane,
      normalizedCallerKeep[lane],
      normalizedOtherKeep[lane],
      itemLimit,
      callerFlags,
      otherFlags,
      normalizedCallerKeep,
    );
    if (!theyCanSend.length || !youCanSend.length) {
      continue;
    }

    lanes.push({
      id: lane,
      theyCanSend,
      youCanSend,
    });
  }

  return lanes;
}

function readStoredCode(value) {
  return typeof value === "string" ? value.trim().toUpperCase() : "";
}

function normalizeStoredLocation(preferences) {
  const countryRaw = readStoredCode(preferences?.matchCountry);
  const country = /^[A-Z]{2}$/.test(countryRaw) ? countryRaw : "";
  const regionRaw = readStoredCode(preferences?.matchRegion);
  const region =
    country && /^[A-Z]{2}-[A-Z0-9]{1,3}$/.test(regionRaw) && regionRaw.startsWith(`${country}-`)
      ? regionRaw
      : "";
  return { country, region };
}

function normalizeLocationFilter(value) {
  return value === "country" || value === "state" ? value : "off";
}

/**
 * Same inclusion rules as frontend/src/lib/matchLocationFilter.js.
 * Location is never copied onto the match row.
 */
function passesMatchLocationFilter(filter, caller, other) {
  const mode = filter === "country" || filter === "state" ? filter : "off";
  const callerCountry = readStoredCode(caller?.country);
  const callerRegion = readStoredCode(caller?.region);
  const otherCountry = readStoredCode(other?.country);
  const otherRegion = readStoredCode(other?.region);

  if (mode === "off") {
    return true;
  }

  if (mode === "country") {
    if (!callerCountry) {
      return true;
    }
    if (!otherCountry) {
      return false;
    }
    return otherCountry === callerCountry;
  }

  if (!callerCountry || !callerRegion) {
    return true;
  }
  if (!otherCountry || !otherRegion) {
    return false;
  }
  return otherCountry === callerCountry && otherRegion === callerRegion;
}

function buildLocationsByUserId(preferencesByUserId) {
  const locationsByUserId = new Map();
  if (!preferencesByUserId) {
    return locationsByUserId;
  }

  for (const [userId, preferences] of preferencesByUserId.entries()) {
    if (!userId) {
      continue;
    }
    locationsByUserId.set(userId, normalizeStoredLocation(preferences));
  }

  return locationsByUserId;
}

function buildMatchesForCaller({
  callerUid,
  userSkuTotals,
  userSkuOfferState = new Map(),
  optedOutUserIds = new Set(),
  lanePrefsByUserId = new Map(),
  keepByUserId = new Map(),
  userSkuFlags = new Map(),
  itemLimit = DEFAULT_PILE_ITEM_LIMIT,
  locationFilter = "off",
  locationsByUserId = new Map(),
}) {
  if (optedOutUserIds.has(callerUid)) {
    return { isCallerOptedOut: true, matches: [] };
  }

  const callerTotals = userSkuTotals.get(callerUid) || new Map();
  const callerOfferState = userSkuOfferState.get(callerUid) || offerStateFromTotals(callerTotals);
  const callerFlags = userSkuFlags.get(callerUid) || new Map();
  const callerKeep = normalizeMatchKeep(keepByUserId.get(callerUid));
  const callerProfile = buildUserMatchProfile(callerOfferState, callerKeep, callerFlags);
  const callerLanePrefs = lanePrefsByUserId.get(callerUid);
  const callerLocation = locationsByUserId.get(callerUid) || { country: "", region: "" };
  const normalizedLocationFilter = normalizeLocationFilter(locationFilter);
  const matches = [];

  for (const [otherUid, otherTotals] of userSkuTotals.entries()) {
    if (otherUid === callerUid || optedOutUserIds.has(otherUid)) {
      continue;
    }

    if (
      !passesMatchLocationFilter(
        normalizedLocationFilter,
        callerLocation,
        locationsByUserId.get(otherUid),
      )
    ) {
      continue;
    }

    const otherFlags = userSkuFlags.get(otherUid) || new Map();
    const otherOfferState = userSkuOfferState.get(otherUid) || offerStateFromTotals(otherTotals);
    const otherKeep = normalizeMatchKeep(keepByUserId.get(otherUid));
    const otherProfile = buildUserMatchProfile(otherOfferState, otherKeep, otherFlags);
    const lanes = buildLanesForCounterparty({
      callerTotals,
      callerOfferState,
      callerExtras: callerProfile.extras,
      otherTotals,
      otherOfferState,
      otherExtras: otherProfile.extras,
      callerLanePrefs,
      otherLanePrefs: lanePrefsByUserId.get(otherUid),
      callerKeep,
      otherKeep,
      callerFlags,
      otherFlags,
      itemLimit,
    });

    if (lanes.length > 0) {
      matches.push({ userId: otherUid, lanes });
    }
  }

  matches.sort((a, b) => a.userId.localeCompare(b.userId));
  return { isCallerOptedOut: false, matches };
}

function normalizeMatchPageSize(value, { defaultSize = DEFAULT_MATCH_PAGE_SIZE } = {}) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return defaultSize;
  }
  return Math.min(MAX_MATCH_PAGE_SIZE, Math.max(1, Math.floor(value)));
}

function normalizeMatchCursor(value) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

/**
 * Cursor-based pagination over counterparty match rows sorted by userId.
 * `cursor` is the last userId from the previous page (exclusive start).
 */
function paginateMatches(matches, { pageSize, cursor } = {}) {
  const normalizedPageSize = normalizeMatchPageSize(pageSize);
  const normalizedCursor = normalizeMatchCursor(cursor);
  const ordered = Array.isArray(matches) ? matches : [];

  let startIndex = 0;
  if (normalizedCursor) {
    const cursorIndex = ordered.findIndex((match) => match.userId === normalizedCursor);
    startIndex = cursorIndex >= 0 ? cursorIndex + 1 : ordered.length;
  }

  const page = ordered.slice(startIndex, startIndex + normalizedPageSize);
  const hasMore = startIndex + normalizedPageSize < ordered.length;
  const nextCursor = hasMore && page.length > 0 ? page[page.length - 1].userId : null;

  return {
    matches: page,
    pageSize: normalizedPageSize,
    nextCursor,
    hasMore,
    totalOnPage: page.length,
  };
}

function normalizeMatchContactSharing(value) {
  if (
    value === MATCH_CONTACT_SHARING.NONE ||
    value === MATCH_CONTACT_SHARING.TRUE_EMAIL ||
    value === MATCH_CONTACT_SHARING.TRADING_EMAIL ||
    value === MATCH_CONTACT_SHARING.DISCORD
  ) {
    return value;
  }
  return MATCH_CONTACT_SHARING.NONE;
}

function trimOptionalString(value) {
  return typeof value === "string" ? value.trim() : "";
}

function resolvePublicDisplayName(user) {
  const displayName = typeof user?.displayName === "string" ? user.displayName.trim() : "";
  if (displayName) {
    return displayName;
  }
  const uid = typeof user?.uid === "string" ? user.uid.trim() : "";
  return uid || "Collector";
}

function resolveMatchContact({ preferences, trueEmail }) {
  const sharing = normalizeMatchContactSharing(preferences?.matchContactSharing);
  const tradingEmail = trimOptionalString(preferences?.tradingEmail);
  const discordHandle = trimOptionalString(preferences?.discordHandle);
  const discordChannel = trimOptionalString(preferences?.discordChannel) || DEFAULT_DISCORD_CHANNEL;
  const email = trimOptionalString(trueEmail);

  if (sharing === MATCH_CONTACT_SHARING.TRADING_EMAIL) {
    if (tradingEmail) {
      return {
        method: MATCH_CONTACT_SHARING.TRADING_EMAIL,
        email: tradingEmail,
        usedFallback: false,
        fallbackReason: null,
      };
    }

    return {
      method: MATCH_CONTACT_SHARING.TRADING_EMAIL,
      usedFallback: false,
      fallbackReason: "Trading email is not set, so no contact details were shared.",
    };
  }

  if (sharing === MATCH_CONTACT_SHARING.DISCORD) {
    if (discordHandle) {
      return {
        method: MATCH_CONTACT_SHARING.DISCORD,
        discordHandle,
        discordChannel,
        usedFallback: false,
        fallbackReason: null,
      };
    }

    return {
      method: MATCH_CONTACT_SHARING.DISCORD,
      usedFallback: false,
      fallbackReason: "Discord information is incomplete, so no contact details were shared.",
    };
  }

  if (sharing === MATCH_CONTACT_SHARING.TRUE_EMAIL) {
    return {
      method: MATCH_CONTACT_SHARING.TRUE_EMAIL,
      email,
      usedFallback: false,
      fallbackReason: null,
    };
  }

  return {
    method: MATCH_CONTACT_SHARING.NONE,
    usedFallback: false,
    fallbackReason: "This collector has not chosen a contact method.",
  };
}

module.exports = {
  DEFAULT_DISCORD_CHANNEL,
  DEFAULT_MATCH_KEEP,
  DEFAULT_MATCH_KEEP_BY_LANE,
  DEFAULT_MATCH_LANES,
  DEFAULT_MATCH_PAGE_SIZE,
  DEFAULT_PILE_ITEM_LIMIT,
  MATCH_CONTACT_SHARING,
  MATCH_LANE_IDS,
  MAX_MATCH_KEEP,
  MAX_MATCH_PAGE_SIZE,
  MIN_MATCH_KEEP,
  buildKeepByUserId,
  buildLanePrefsByUserId,
  buildLanesForCounterparty,
  buildLocationsByUserId,
  buildMatchesForCaller,
  buildUserMatchProfile,
  buildUserSkuFlags,
  buildUserSkuOfferState,
  buildUserSkuTotals,
  isMatchLaneEnabled,
  laneForSkuId,
  normalizeLocationFilter,
  normalizeMatchContactSharing,
  normalizeMatchCursor,
  normalizeMatchKeep,
  normalizeMatchLanes,
  normalizeMatchPageSize,
  normalizeQuantity,
  normalizeStoredLocation,
  paginateMatches,
  passesMatchLocationFilter,
  resolveMatchContact,
  resolvePublicDisplayName,
};
