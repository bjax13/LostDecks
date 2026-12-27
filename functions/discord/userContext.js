"use strict";

const { getAuth } = require("firebase-admin/auth");
const { FieldValue } = require("firebase-admin/firestore");
const { normalizeMatchKeep, resolvePublicDisplayName } = require("../matches");
const { encodeIsoSkuList, encodeUftSkuList } = require("../shareListEncoding");
const { buildIsoUftSkuLists } = require("./isoUftPost");
const { getUidForDiscordUser } = require("./linkFirestore");

const SHARE_DOC_VERSION = 2;

async function loadCollectionEntries(db, uid) {
  const snapshot = await db.collection("collections").where("ownerUid", "==", uid).get();
  return snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
}

async function loadUserPreferences(db, uid) {
  const snap = await db.collection("userPreferences").doc(uid).get();
  return snap.exists ? snap.data() : {};
}

async function resolveDisplayName(uid) {
  try {
    const user = await getAuth().getUser(uid);
    return resolvePublicDisplayName(user) || "Collector";
  } catch {
    return "Collector";
  }
}

async function loadLinkedUserContext(db, discordUserId) {
  const uid = await getUidForDiscordUser(db, discordUserId);
  if (!uid) {
    return { linked: false };
  }
  const [entries, preferences] = await Promise.all([
    loadCollectionEntries(db, uid),
    loadUserPreferences(db, uid),
  ]);
  const matchKeep = normalizeMatchKeep(preferences.matchKeep);
  const publicShareId =
    typeof preferences.publicShareId === "string" ? preferences.publicShareId.trim() : "";
  return {
    linked: true,
    uid,
    entries,
    preferences,
    matchKeep,
    publicShareId,
  };
}

async function loadShareIfActive(db, shareId) {
  if (!shareId) {
    return null;
  }
  const snap = await db.collection("shares").doc(shareId).get();
  if (!snap.exists) {
    return null;
  }
  const data = snap.data();
  if (data?.revokedAt) {
    return null;
  }
  return { id: snap.id, ...data };
}

function buildShareSnapshotPayload({ ownerUid, displayName, entries, matchKeep, preferences }) {
  const { iso, uft } = buildIsoUftSkuLists(entries ?? [], { matchKeep });
  const docData = {
    ownerUid,
    displayName: displayName.slice(0, 60) || "Collector",
    iso: encodeIsoSkuList(iso),
    uft: encodeUftSkuList(uft),
    version: SHARE_DOC_VERSION,
    updatedAt: FieldValue.serverTimestamp(),
  };
  const handle =
    typeof preferences.discordHandle === "string"
      ? preferences.discordHandle.trim().slice(0, 100)
      : "";
  const region =
    typeof preferences.matchRegion === "string" ? preferences.matchRegion.trim().slice(0, 60) : "";
  docData.discordHandle = handle || FieldValue.delete();
  docData.region = region || FieldValue.delete();
  return { docData, isoCount: iso.length, uftCount: uft.length };
}

async function refreshUserShare(db, context) {
  const shareId = context.publicShareId;
  const existing = await loadShareIfActive(db, shareId);
  if (!existing) {
    return { ok: false, reason: "no_share" };
  }
  const ownerUid = typeof existing.ownerUid === "string" ? existing.ownerUid : "";
  if (ownerUid !== context.uid) {
    return { ok: false, reason: "not_owner" };
  }
  const displayName = await resolveDisplayName(context.uid);
  const { docData, isoCount, uftCount } = buildShareSnapshotPayload({
    ownerUid: context.uid,
    displayName,
    entries: context.entries,
    matchKeep: context.matchKeep,
    preferences: context.preferences,
  });
  const { ownerUid: _ownerUid, ...updateFields } = docData;
  await db.collection("shares").doc(shareId).update(updateFields);
  return { ok: true, shareId, isoCount, uftCount };
}

function computeUserSkuSets(entries, matchKeep) {
  const { iso, uft } = buildIsoUftSkuLists(entries ?? [], { matchKeep });
  const isoSet = new Set(iso);
  const uftSet = new Set();
  const uftQty = new Map();
  for (const row of uft) {
    uftSet.add(row.skuId);
    uftQty.set(row.skuId, row.quantity);
  }
  return { isoSet, uftSet, uftQty };
}

module.exports = {
  SHARE_DOC_VERSION,
  loadCollectionEntries,
  loadUserPreferences,
  loadLinkedUserContext,
  loadShareIfActive,
  buildShareSnapshotPayload,
  refreshUserShare,
  computeUserSkuSets,
  resolveDisplayName,
};
