"use strict";

const { FieldValue, getFirestore } = require("firebase-admin/firestore");
const { HttpsError, onCall } = require("firebase-functions/v2/https");
const {
  createDiscordLinkToken,
  deleteDiscordLinksForUid,
  getDiscordLinkForUserId,
} = require("./discord/linkFirestore");

function uidOrEmpty(value) {
  return typeof value === "string" ? value : "";
}

function readLinkTokenData(snap) {
  if (!snap.exists) {
    throw new HttpsError("not-found", "This link request was not found or already used.");
  }
  const data = snap.data();
  if (data.used) {
    throw new HttpsError("failed-precondition", "This link was already used.");
  }
  const expiresAt = data.expiresAt?.toDate?.() ?? data.expiresAt;
  if (!(expiresAt instanceof Date) || expiresAt.getTime() <= Date.now()) {
    throw new HttpsError(
      "deadline-exceeded",
      "This link expired. Run /stash link in Discord again.",
    );
  }
  const discordUserId = typeof data.discordUserId === "string" ? data.discordUserId : "";
  if (!discordUserId) {
    throw new HttpsError("internal", "Invalid link token.");
  }
  const discordUsername =
    typeof data.discordUsername === "string" ? data.discordUsername.trim().slice(0, 100) : "";
  return { data, discordUserId, discordUsername };
}

async function consumeLinkToken(db, token) {
  const ref = db.collection("discordLinkTokens").doc(token);
  const snap = await ref.get();
  const { data, discordUserId, discordUsername } = readLinkTokenData(snap);
  return { ref, data, discordUserId, discordUsername };
}

async function completeDiscordLinkHandler(request) {
  const uid = uidOrEmpty(request.auth?.uid);
  if (!uid) {
    throw new HttpsError("unauthenticated", "You must be signed in.");
  }
  const token = typeof request.data?.token === "string" ? request.data.token.trim() : "";
  if (!/^[\da-f]{64}$/i.test(token)) {
    throw new HttpsError("invalid-argument", "Invalid link token.");
  }
  const force = request.data?.force === true;

  const db = getFirestore();
  const { ref: tokenRef, data: tokenData, discordUserId } = await consumeLinkToken(db, token);

  const existingForDiscord = await db.collection("discordLinks").doc(discordUserId).get();
  if (existingForDiscord.exists) {
    const existingUid = existingForDiscord.data()?.uid;
    if (existingUid && existingUid !== uid && !force) {
      throw new HttpsError(
        "already-exists",
        "This Discord account is already linked to another ShardStash user.",
      );
    }
  }

  const existingForUser = await getDiscordLinkForUserId(db, uid);
  if (existingForUser && existingForUser.discordUserId !== discordUserId && !force) {
    throw new HttpsError(
      "already-exists",
      "Your ShardStash account is already linked to a different Discord account.",
    );
  }

  const batch = db.batch();
  batch.set(db.collection("discordLinks").doc(discordUserId), {
    uid,
    discordUsername: tokenData.discordUsername || "",
    linkedAt: FieldValue.serverTimestamp(),
  });
  batch.update(tokenRef, { used: true, usedAt: FieldValue.serverTimestamp(), uid });
  await batch.commit();

  if (existingForUser && existingForUser.discordUserId !== discordUserId) {
    await db.collection("discordLinks").doc(existingForUser.discordUserId).delete();
  }

  return {
    linked: true,
    discordUserId,
    discordUsername: tokenData.discordUsername || "",
  };
}

async function previewDiscordLinkHandler(request) {
  const uid = uidOrEmpty(request.auth?.uid);
  if (!uid) {
    throw new HttpsError("unauthenticated", "You must be signed in.");
  }
  const token = typeof request.data?.token === "string" ? request.data.token.trim() : "";
  if (!/^[\da-f]{64}$/i.test(token)) {
    throw new HttpsError("invalid-argument", "Invalid link token.");
  }
  const db = getFirestore();
  const snap = await db.collection("discordLinkTokens").doc(token).get();
  const { discordUserId, discordUsername } = readLinkTokenData(snap);
  return { discordUserId, discordUsername };
}

async function getDiscordLinkStatusHandler(request) {
  const uid = uidOrEmpty(request.auth?.uid);
  if (!uid) {
    throw new HttpsError("unauthenticated", "You must be signed in.");
  }
  const db = getFirestore();
  const link = await getDiscordLinkForUserId(db, uid);
  if (!link) {
    return { linked: false };
  }
  return {
    linked: true,
    discordUserId: link.discordUserId,
    discordUsername: link.discordUsername || "",
    linkedAt: link.linkedAt ?? null,
  };
}

async function unlinkDiscordAccountHandler(request) {
  const uid = uidOrEmpty(request.auth?.uid);
  if (!uid) {
    throw new HttpsError("unauthenticated", "You must be signed in.");
  }
  const db = getFirestore();
  const removed = await deleteDiscordLinksForUid(db, uid);
  return { unlinked: removed > 0 };
}

const completeDiscordLink = onCall({ maxInstances: 5 }, completeDiscordLinkHandler);
const previewDiscordLink = onCall({ maxInstances: 5 }, previewDiscordLinkHandler);
const getDiscordLinkStatus = onCall({ maxInstances: 5 }, getDiscordLinkStatusHandler);
const unlinkDiscordAccount = onCall({ maxInstances: 5 }, unlinkDiscordAccountHandler);

module.exports = {
  completeDiscordLink,
  previewDiscordLink,
  getDiscordLinkStatus,
  unlinkDiscordAccount,
  __test: {
    completeDiscordLinkHandler,
    previewDiscordLinkHandler,
    getDiscordLinkStatusHandler,
    unlinkDiscordAccountHandler,
    consumeLinkToken,
    readLinkTokenData,
    createDiscordLinkToken,
  },
};
