"use strict";

const { getFirestore } = require("firebase-admin/firestore");
const { assertSiteAdmin } = require("./adminCollections");
const {
  buildKeepByUserId,
  buildLanePrefsByUserId,
  buildLocationsByUserId,
  buildMatchesForCaller,
  buildUserSkuFlags,
  buildUserSkuOfferState,
  buildUserSkuTotals,
} = require("./matches");

const ADMIN_REPORTS_CONFIG_PATH = ["config", "adminReports"];
const MAX_ADMIN_TRADE_PAIRS = 500;

/**
 * @param {unknown} value
 * @returns {string[]}
 */
function parseIsoReportExcludedUids(value) {
  if (Array.isArray(value)) {
    return value.filter((uid) => typeof uid === "string" && uid.trim().length > 0);
  }
  if (value && typeof value === "object") {
    return Object.entries(value)
      .filter(([uid, flag]) => typeof uid === "string" && uid.trim().length > 0 && flag === true)
      .map(([uid]) => uid.trim());
  }
  return [];
}

function uidOrEmpty(value) {
  return typeof value === "string" ? value : "";
}

/**
 * @param {import("./matches").LaneRow[]} lanes
 * @param {boolean} callerIsLeftUid
 */
function canonicalPairLanes(lanes, callerIsLeftUid) {
  if (!Array.isArray(lanes)) {
    return [];
  }

  return lanes.map((lane) => {
    const id = typeof lane?.id === "string" ? lane.id : "";
    const youCanSend = Array.isArray(lane?.youCanSend) ? lane.youCanSend : [];
    const theyCanSend = Array.isArray(lane?.theyCanSend) ? lane.theyCanSend : [];
    return {
      id,
      leftCanSend: callerIsLeftUid ? youCanSend : theyCanSend,
      rightCanSend: callerIsLeftUid ? theyCanSend : youCanSend,
    };
  });
}

/**
 * @param {Array<{ leftCanSend: object[]; rightCanSend: object[] }>} lanes
 */
function countMatchedSkus(lanes) {
  const skuIds = new Set();
  for (const lane of lanes) {
    for (const pile of [lane.leftCanSend, lane.rightCanSend]) {
      if (!Array.isArray(pile)) {
        continue;
      }
      for (const item of pile) {
        const skuId = typeof item?.skuId === "string" ? item.skuId.trim() : "";
        if (skuId) {
          skuIds.add(skuId);
        }
      }
    }
  }
  return skuIds.size;
}

/**
 * Build every mutual trade-match pair using the same rules as getTradeMatches.
 *
 * @param {object} input
 * @param {Array<Record<string, unknown>>} input.collectionDocs
 * @param {Map<string, object>} input.preferencesByUserId
 * @param {Set<string>} input.optedOutUserIds
 * @param {Set<string>} input.excludedReportUids
 */
function buildAdminTradeMatchPairs({
  collectionDocs,
  preferencesByUserId,
  optedOutUserIds,
  excludedReportUids,
  accountFilter = null,
}) {
  const userSkuTotals = buildUserSkuTotals(collectionDocs);
  const userSkuOfferState = buildUserSkuOfferState(collectionDocs);
  const userSkuFlags = buildUserSkuFlags(collectionDocs);
  const lanePrefsByUserId = buildLanePrefsByUserId(preferencesByUserId);
  const keepByUserId = buildKeepByUserId(preferencesByUserId);
  const locationsByUserId = buildLocationsByUserId(preferencesByUserId);

  const suppressedUserIds = new Set([...optedOutUserIds, ...excludedReportUids]);
  const pairByKey = new Map();

  const normalizedFilter =
    typeof accountFilter === "string" && accountFilter.trim() ? accountFilter.trim() : null;
  const callerUids = normalizedFilter
    ? userSkuTotals.has(normalizedFilter)
      ? [normalizedFilter]
      : []
    : [...userSkuTotals.keys()];

  for (const callerUid of callerUids) {
    if (suppressedUserIds.has(callerUid)) {
      continue;
    }

    const { matches } = buildMatchesForCaller({
      callerUid,
      userSkuTotals,
      userSkuOfferState,
      optedOutUserIds: suppressedUserIds,
      lanePrefsByUserId,
      keepByUserId,
      userSkuFlags,
      locationFilter: "off",
      locationsByUserId,
    });

    for (const match of matches) {
      const otherUid = match.userId;
      if (suppressedUserIds.has(otherUid)) {
        continue;
      }

      const leftUid = callerUid < otherUid ? callerUid : otherUid;
      const rightUid = callerUid < otherUid ? otherUid : callerUid;
      const pairKey = `${leftUid}\0${rightUid}`;
      if (pairByKey.has(pairKey)) {
        continue;
      }

      const lanes = canonicalPairLanes(match.lanes, callerUid === leftUid);
      pairByKey.set(pairKey, {
        leftUid,
        rightUid,
        lanes,
        matchCount: countMatchedSkus(lanes),
      });
    }
  }

  const pairs = [...pairByKey.values()];
  pairs.sort((a, b) => {
    if (b.matchCount !== a.matchCount) {
      return b.matchCount - a.matchCount;
    }
    const byLeft = a.leftUid.localeCompare(b.leftUid);
    if (byLeft !== 0) {
      return byLeft;
    }
    return a.rightUid.localeCompare(b.rightUid);
  });

  return pairs;
}

/**
 * @param {object[]} sortedPairs Full list sorted by match breadth.
 * @param {number} [maxPairs]
 */
function finalizeAdminTradeMatchesResponse(sortedPairs, maxPairs = MAX_ADMIN_TRADE_PAIRS) {
  const safeMax =
    typeof maxPairs === "number" && Number.isFinite(maxPairs) && maxPairs > 0
      ? Math.floor(maxPairs)
      : MAX_ADMIN_TRADE_PAIRS;
  const totalPairCount = sortedPairs.length;
  const truncated = totalPairCount > safeMax;
  return {
    pairs: truncated ? sortedPairs.slice(0, safeMax) : sortedPairs,
    totalPairCount,
    truncated,
    maxPairs: safeMax,
  };
}

function normalizeAccountFilter(value) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

async function loadPreferencesForUserIds(db, userIds) {
  const preferencesByUserId = new Map();
  const uniqueIds = [...new Set(userIds.map(uidOrEmpty).filter(Boolean))];
  if (!uniqueIds.length) {
    return preferencesByUserId;
  }

  for (let index = 0; index < uniqueIds.length; index += 100) {
    const batchIds = uniqueIds.slice(index, index + 100);
    const refs = batchIds.map((userId) => db.collection("userPreferences").doc(userId));
    const snapshots = await db.getAll(...refs);
    for (const snapshot of snapshots) {
      preferencesByUserId.set(snapshot.id, snapshot.exists ? snapshot.data() : {});
    }
  }

  return preferencesByUserId;
}

async function getAdminTradeMatchesReportHandler(request) {
  assertSiteAdmin(request);

  const db = getFirestore();
  const accountFilter = normalizeAccountFilter(request.data?.accountUid);

  const [collectionsSnapshot, optedOutSnapshot, configSnapshot] = await Promise.all([
    db.collection("collections").get(),
    db.collection("userPreferences").where("matchingOptOut", "==", true).get(),
    db.doc(ADMIN_REPORTS_CONFIG_PATH.join("/")).get(),
  ]);

  const collectionDocs = collectionsSnapshot.docs.map((snapshot) => ({
    id: snapshot.id,
    ...snapshot.data(),
  }));
  const userSkuTotals = buildUserSkuTotals(collectionDocs);
  const preferenceUserIds = [...userSkuTotals.keys()];
  const preferencesByUserId = await loadPreferencesForUserIds(db, preferenceUserIds);

  const optedOutUserIds = new Set(
    optedOutSnapshot.docs.map((snapshot) => uidOrEmpty(snapshot.id)).filter(Boolean),
  );
  const excludedReportUids = new Set(
    parseIsoReportExcludedUids(
      configSnapshot.exists ? configSnapshot.data()?.isoReportExcludedUids : null,
    ),
  );

  const discoveredPairs = buildAdminTradeMatchPairs({
    collectionDocs,
    preferencesByUserId,
    optedOutUserIds,
    excludedReportUids,
    accountFilter,
  });

  const finalized = finalizeAdminTradeMatchesResponse(discoveredPairs);

  return {
    pairs: finalized.pairs,
    excludedUids: [...excludedReportUids].sort(),
    optedOutCount: optedOutUserIds.size,
    totalPairCount: finalized.totalPairCount,
    truncated: finalized.truncated,
    maxPairs: finalized.maxPairs,
    accountFilter,
  };
}

module.exports = {
  MAX_ADMIN_TRADE_PAIRS,
  buildAdminTradeMatchPairs,
  canonicalPairLanes,
  countMatchedSkus,
  finalizeAdminTradeMatchesResponse,
  getAdminTradeMatchesReportHandler,
  parseIsoReportExcludedUids,
};
