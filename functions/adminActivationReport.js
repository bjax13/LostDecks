"use strict";

const { getAuth } = require("firebase-admin/auth");
const { getFirestore } = require("firebase-admin/firestore");
const { assertSiteAdmin } = require("./adminCollections");
const { normalizeQuantity } = require("./matches");

/**
 * @param {unknown} entry
 * @returns {boolean}
 */
function entryCountsAsCollectionItem(entry) {
  const quantity = normalizeQuantity(entry?.quantity);
  const tradeFlag = entry?.tradeFlag;
  return quantity > 0 || tradeFlag === "iso" || tradeFlag === "uft";
}

/**
 * @param {FirebaseFirestore.Timestamp | { toMillis?: () => number; toDate?: () => Date } | Date | string | number | null | undefined} value
 * @returns {number | null}
 */
function timestampToMillis(value) {
  if (value == null) {
    return null;
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (value instanceof Date) {
    const ms = value.getTime();
    return Number.isFinite(ms) ? ms : null;
  }
  if (typeof value === "string") {
    const ms = Date.parse(value);
    return Number.isFinite(ms) ? ms : null;
  }
  if (typeof value.toMillis === "function") {
    const ms = value.toMillis();
    return Number.isFinite(ms) ? ms : null;
  }
  if (typeof value.toDate === "function") {
    const ms = value.toDate().getTime();
    return Number.isFinite(ms) ? ms : null;
  }
  return null;
}

/**
 * @param {import("firebase-admin/auth").UserRecord | { metadata?: { creationTime?: string } }} user
 * @returns {number | null}
 */
function authUserCreatedAtMs(user) {
  const raw = user?.metadata?.creationTime;
  if (typeof raw !== "string" || !raw.trim()) {
    return null;
  }
  const ms = Date.parse(raw);
  return Number.isFinite(ms) ? ms : null;
}

/**
 * @param {Iterable<Record<string, unknown>>} collectionDocs
 * @returns {Map<string, number>}
 */
/** Earliest qualifying row per owner from the current Firestore snapshot (rows are hard-deleted on remove). */
function buildEarliestCurrentItemAtMsByOwner(collectionDocs) {
  const firstByOwner = new Map();

  for (const entry of collectionDocs) {
    if (!entryCountsAsCollectionItem(entry)) {
      continue;
    }
    const ownerUid = typeof entry?.ownerUid === "string" ? entry.ownerUid.trim() : "";
    if (!ownerUid) {
      continue;
    }
    const updatedAtMs = timestampToMillis(entry.updatedAt);
    if (updatedAtMs == null) {
      continue;
    }
    const previous = firstByOwner.get(ownerUid);
    if (previous == null || updatedAtMs < previous) {
      firstByOwner.set(ownerUid, updatedAtMs);
    }
  }

  return firstByOwner;
}

/**
 * @param {Array<{ uid?: string; metadata?: { creationTime?: string } }>} authUsers
 * @param {Array<Record<string, unknown>>} collectionDocs
 * @returns {Array<{ uid: string; signedUpAtMs: number | null; earliestCurrentItemAtMs: number | null }>}
 */
function buildActivationAccountRows(authUsers, collectionDocs) {
  const earliestCurrentItemAtMsByOwner = buildEarliestCurrentItemAtMsByOwner(collectionDocs);
  const rows = [];

  for (const user of authUsers) {
    const uid = typeof user?.uid === "string" ? user.uid.trim() : "";
    if (!uid) {
      continue;
    }
    const signedUpAtMs = authUserCreatedAtMs(user);
    // null when the user has no qualifying rows in the current snapshot (including after hard-deletes).
    const earliestCurrentItemAtMs = earliestCurrentItemAtMsByOwner.get(uid) ?? null;
    rows.push({ uid, signedUpAtMs, earliestCurrentItemAtMs });
  }

  return rows;
}

async function listAuthUsersWithMetadata() {
  const auth = getAuth();
  const users = [];
  let pageToken;
  do {
    const page = await auth.listUsers(1000, pageToken);
    for (const user of page.users) {
      users.push({
        uid: user.uid,
        metadata: {
          creationTime: user.metadata?.creationTime ?? "",
        },
      });
    }
    pageToken = page.pageToken;
  } while (pageToken);
  return users;
}

async function listCollectionDocsForActivation() {
  const snapshot = await getFirestore()
    .collection("collections")
    .select("ownerUid", "quantity", "tradeFlag", "updatedAt")
    .get();
  return snapshot.docs.map((snapshotDoc) => snapshotDoc.data());
}

async function getAdminActivationReportHandler(request, deps = {}) {
  assertSiteAdmin(request);
  const loadUsers = deps.listAuthUsersWithMetadata || listAuthUsersWithMetadata;
  const loadCollections = deps.listCollectionDocsForActivation || listCollectionDocsForActivation;
  const [authUsers, collectionDocs] = await Promise.all([loadUsers(), loadCollections()]);
  return { accounts: buildActivationAccountRows(authUsers, collectionDocs) };
}

module.exports = {
  authUserCreatedAtMs,
  buildActivationAccountRows,
  buildEarliestCurrentItemAtMsByOwner,
  entryCountsAsCollectionItem,
  getAdminActivationReportHandler,
  timestampToMillis,
};
