const { initializeApp, getApps } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { getFirestore } = require("firebase-admin/firestore");
const { logger } = require("firebase-functions");
const { HttpsError, onCall } = require("firebase-functions/v2/https");
const { listAdminCollectorsHandler } = require("./adminCollections");
const { getAdminActivationReportHandler } = require("./adminActivationReport");
const { getAdminGrowthReportHandler } = require("./adminGrowthReport");
const { getAdminRetentionCohortsHandler } = require("./retentionCohorts");
const { getAdminTradeMatchesReportHandler } = require("./adminTradeMatchesReport");
const { deleteMyAccount, __test: deleteAccountTest } = require("./deleteAccount");
const {
  buildKeepByUserId,
  buildLanePrefsByUserId,
  buildLocationsByUserId,
  buildMatchesForCaller,
  buildUserSkuFlags,
  buildUserSkuOfferState,
  buildUserSkuTotals,
  DEFAULT_MATCH_PAGE_SIZE,
  normalizeLocationFilter,
  normalizeMatchCursor,
  normalizeMatchPageSize,
  paginateMatches,
  resolveMatchContact,
  resolvePublicDisplayName,
} = require("./matches");
const { enforceCallCooldown } = require("./rateLimit");
const { loadMatchScanInputs } = require("./matchScanCache");
const { analyzeCollectionPhotos } = require("./aiPhotoImport");
const { getAdminImportsReportHandler } = require("./adminImportsReport");
const { renderShareMeta } = require("./shareMeta");
const { renderRouteMeta } = require("./routeMeta");
const { discordInteractions } = require("./discord/interactions");
const {
  completeDiscordLink,
  previewDiscordLink,
  getDiscordLinkStatus,
  unlinkDiscordAccount,
} = require("./discordLink");

if (!getApps().length) {
  initializeApp();
}

const RUNNING_IN_EMULATOR = process.env.FUNCTIONS_EMULATOR === "true";
// Leave enforcement off until production Hosting bakes a reCAPTCHA Enterprise site key
// and App Check metrics show verified requests. Setting ENFORCE_APP_CHECK=true before
// that would reject live callable traffic from browsers that still have no token.
const ENFORCE_APP_CHECK = process.env.ENFORCE_APP_CHECK === "true" && !RUNNING_IN_EMULATOR;

async function resolveAuthProfiles(userIds) {
  if (!userIds.length) {
    return new Map();
  }

  const auth = getAuth();
  const profilesByUserId = new Map();

  for (let index = 0; index < userIds.length; index += 100) {
    const batchIds = userIds.slice(index, index + 100);
    const result = await auth.getUsers(batchIds.map((uid) => ({ uid })));
    for (const user of result.users) {
      const uid = uidOrEmpty(user.uid);
      profilesByUserId.set(uid, {
        displayName: resolvePublicDisplayName(user),
        email: typeof user.email === "string" ? user.email : "",
      });
    }
  }

  return profilesByUserId;
}

async function loadPreferencesByUserId(db, userIds) {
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

function uidOrEmpty(value) {
  return typeof value === "string" ? value : "";
}

exports.getTradeMatches = onCall(
  {
    enforceAppCheck: ENFORCE_APP_CHECK,
    maxInstances: 5,
    timeoutSeconds: 60,
    // Do not add concurrency > 1 without also setting cpu >= 1 (gen2 rejects it on small instances).
  },
  async (request) => {
    const callerUid = uidOrEmpty(request.auth?.uid);
    if (!callerUid) {
      throw new HttpsError("unauthenticated", "You must be signed in to view trade matches.");
    }

    try {
      console.info(request.app ? "appcheck:ok" : "appcheck:missing");

      const pageSize = normalizeMatchPageSize(request.data?.pageSize, {
        defaultSize: DEFAULT_MATCH_PAGE_SIZE,
      });
      const cursor = normalizeMatchCursor(request.data?.cursor);
      const locationFilter = normalizeLocationFilter(request.data?.locationFilter);

      const db = getFirestore();
      await enforceCallCooldown(db, callerUid);
      const { collectionDocs, optedOutUserIds } = await loadMatchScanInputs(db);
      const userSkuTotals = buildUserSkuTotals(collectionDocs);
      const userSkuOfferState = buildUserSkuOfferState(collectionDocs);
      const userSkuFlags = buildUserSkuFlags(collectionDocs);
      const preferenceUserIds = [callerUid, ...userSkuTotals.keys()];
      const preferencesByUserId = await loadPreferencesByUserId(db, preferenceUserIds);
      const lanePrefsByUserId = buildLanePrefsByUserId(preferencesByUserId);
      const keepByUserId = buildKeepByUserId(preferencesByUserId);
      const locationsByUserId = buildLocationsByUserId(preferencesByUserId);

      const { isCallerOptedOut, matches } = buildMatchesForCaller({
        callerUid,
        userSkuTotals,
        userSkuOfferState,
        optedOutUserIds,
        lanePrefsByUserId,
        keepByUserId,
        userSkuFlags,
        locationFilter,
        locationsByUserId,
      });

      if (isCallerOptedOut) {
        return {
          callerOptedOut: true,
          matches: [],
          pageSize,
          nextCursor: null,
          hasMore: false,
          totalOnPage: 0,
        };
      }

      const page = paginateMatches(matches, { pageSize, cursor });
      const counterpartyIds = page.matches.map((match) => match.userId);
      const profilesByUserId = await resolveAuthProfiles(counterpartyIds);

      const payload = page.matches.map((match) => {
        const profile = profilesByUserId.get(match.userId) || {
          displayName: match.userId,
          email: "",
        };
        const contact = resolveMatchContact({
          preferences: preferencesByUserId.get(match.userId) || {},
          trueEmail: profile.email,
        });

        // Location stays on the owner's userPreferences doc. Do not add it here.
        return {
          userId: match.userId,
          displayName: profile.displayName,
          lanes: match.lanes,
          contact,
        };
      });

      return {
        callerOptedOut: false,
        matches: payload,
        pageSize: page.pageSize,
        nextCursor: page.nextCursor,
        hasMore: page.hasMore,
        totalOnPage: page.totalOnPage,
      };
    } catch (err) {
      if (err instanceof HttpsError) {
        throw err;
      }
      logger.error("getTradeMatches failed", { uid: callerUid, err });
      throw new HttpsError("internal", "Could not load matches. Please try again.");
    }
  },
);

exports.listAdminCollectors = onCall(
  {
    enforceAppCheck: ENFORCE_APP_CHECK,
    maxInstances: 2,
    timeoutSeconds: 60,
  },
  (request) => listAdminCollectorsHandler(request),
);

exports.getAdminActivationReport = onCall(
  {
    enforceAppCheck: ENFORCE_APP_CHECK,
    maxInstances: 2,
    timeoutSeconds: 120,
  },
  (request) => getAdminActivationReportHandler(request),
);

exports.getAdminGrowthReport = onCall(
  {
    enforceAppCheck: ENFORCE_APP_CHECK,
    maxInstances: 2,
    timeoutSeconds: 120,
  },
  (request) => getAdminGrowthReportHandler(request),
);

exports.getAdminRetentionCohorts = onCall(
  {
    enforceAppCheck: ENFORCE_APP_CHECK,
    maxInstances: 2,
    timeoutSeconds: 120,
  },
  (request) => getAdminRetentionCohortsHandler(request),
);

exports.getAdminTradeMatchesReport = onCall(
  {
    enforceAppCheck: ENFORCE_APP_CHECK,
    maxInstances: 2,
    timeoutSeconds: 120,
  },
  async (request) => {
    try {
      return await getAdminTradeMatchesReportHandler(request);
    } catch (err) {
      if (err instanceof HttpsError) {
        throw err;
      }
      logger.error("getAdminTradeMatchesReport failed", {
        uid: uidOrEmpty(request.auth?.uid),
        err,
      });
      throw new HttpsError(
        "internal",
        "Could not load the trade matches report. Please try again.",
      );
    }
  },
);

exports.getAdminImportsReport = onCall(
  {
    enforceAppCheck: ENFORCE_APP_CHECK,
    maxInstances: 2,
    timeoutSeconds: 30,
  },
  (request) => getAdminImportsReportHandler(request),
);

exports.deleteMyAccount = deleteMyAccount;
exports.analyzeCollectionPhotos = analyzeCollectionPhotos;
exports.renderShareMeta = renderShareMeta;
exports.renderRouteMeta = renderRouteMeta;
exports.discordInteractions = discordInteractions;
exports.completeDiscordLink = completeDiscordLink;
exports.previewDiscordLink = previewDiscordLink;
exports.getDiscordLinkStatus = getDiscordLinkStatus;
exports.unlinkDiscordAccount = unlinkDiscordAccount;

exports.__test = {
  loadPreferencesByUserId,
  loadMatchScanInputs,
  resolveAuthProfiles,
  resolveMatchContact,
  ...deleteAccountTest,
};
