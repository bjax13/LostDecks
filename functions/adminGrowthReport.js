"use strict";

const { getAuth } = require("firebase-admin/auth");
const { getFirestore } = require("firebase-admin/firestore");
const { assertSiteAdmin } = require("./adminCollections");

const LIST_USERS_PAGE_SIZE = 1000;

/**
 * @param {string | undefined} value Auth metadata time string
 * @returns {number | null}
 */
function parseAuthTimestamp(value) {
  if (typeof value !== "string" || !value.trim()) {
    return null;
  }
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

/**
 * @param {number | null | undefined} a
 * @param {number | null | undefined} b
 * @returns {number | null}
 */
function maxTimestampMs(a, b) {
  const values = [a, b].filter((ms) => typeof ms === "number" && Number.isFinite(ms));
  if (values.length === 0) {
    return null;
  }
  return Math.max(...values);
}

/**
 * @param {Array<{ ownerUid?: string; updatedAt?: { toMillis?: () => number } }>} collectionDocs
 * @returns {Map<string, number>}
 */
function buildLastCollectionUpdateByOwner(collectionDocs) {
  const byOwner = new Map();
  for (const doc of collectionDocs) {
    const ownerUid = typeof doc?.ownerUid === "string" ? doc.ownerUid.trim() : "";
    if (!ownerUid) {
      continue;
    }
    const updatedAt = doc.updatedAt;
    const ms =
      updatedAt && typeof updatedAt.toMillis === "function"
        ? updatedAt.toMillis()
        : typeof updatedAt?._seconds === "number"
          ? updatedAt._seconds * 1000
          : null;
    if (!Number.isFinite(ms)) {
      continue;
    }
    const existing = byOwner.get(ownerUid);
    if (existing == null || ms > existing) {
      byOwner.set(ownerUid, ms);
    }
  }
  return byOwner;
}

async function listAuthUsersWithMetadata() {
  const auth = getAuth();
  const users = [];
  let pageToken;
  do {
    const page = await auth.listUsers(LIST_USERS_PAGE_SIZE, pageToken);
    for (const user of page.users) {
      const uid = typeof user.uid === "string" ? user.uid.trim() : "";
      if (!uid) {
        continue;
      }
      users.push({
        uid,
        createdAtMs: parseAuthTimestamp(user.metadata?.creationTime),
        lastSignInAtMs: parseAuthTimestamp(user.metadata?.lastSignInTime),
      });
    }
    pageToken = page.pageToken;
  } while (pageToken);
  return users;
}

async function listCollectionUpdateDocs() {
  const snapshot = await getFirestore()
    .collection("collections")
    .select("ownerUid", "updatedAt")
    .get();
  return snapshot.docs.map((snapshotDoc) => snapshotDoc.data());
}

/**
 * @param {Array<{ uid: string; createdAtMs: number | null; lastSignInAtMs: number | null }>} authUsers
 * @param {Map<string, number>} lastCollectionByOwner
 */
function buildGrowthUserRows(authUsers, lastCollectionByOwner) {
  return authUsers.map((user) => {
    const lastCollectionAtMs = lastCollectionByOwner.get(user.uid) ?? null;
    return {
      uid: user.uid,
      createdAtMs: user.createdAtMs,
      lastActiveAtMs: maxTimestampMs(user.lastSignInAtMs, lastCollectionAtMs),
    };
  });
}

async function getAdminGrowthReportHandler(request, deps = {}) {
  assertSiteAdmin(request);
  const loadUsers = deps.listAuthUsersWithMetadata || listAuthUsersWithMetadata;
  const loadCollections = deps.listCollectionUpdateDocs || listCollectionUpdateDocs;
  const [authUsers, collectionDocs] = await Promise.all([loadUsers(), loadCollections()]);
  const lastCollectionByOwner = buildLastCollectionUpdateByOwner(collectionDocs);
  return {
    users: buildGrowthUserRows(authUsers, lastCollectionByOwner),
    fetchedAtMs: Date.now(),
  };
}

module.exports = {
  buildGrowthUserRows,
  buildLastCollectionUpdateByOwner,
  getAdminGrowthReportHandler,
  maxTimestampMs,
  parseAuthTimestamp,
};
