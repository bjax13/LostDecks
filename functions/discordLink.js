"use strict";

const adminFirestore = require("firebase-admin/firestore");
const { FieldValue } = adminFirestore;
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

  const db = adminFirestore.getFirestore();
  const tokenRef = db.collection("discordLinkTokens").doc(token);
  let discordUserId = "";
  let discordUsername = "";

  await db.runTransaction(async (tx) => {
    const tokenSnap = await tx.get(tokenRef);
    const { data: tokenData, discordUserId: tokenDiscordUserId } = readLinkTokenData(tokenSnap);
    discordUserId = tokenDiscordUserId;
    discordUsername =
      typeof tokenData.discordUsername === "string" ? tokenData.discordUsername : "";

    const existingForDiscordRef = db.collection("discordLinks").doc(discordUserId);
    const existingForDiscord = await tx.get(existingForDiscordRef);
    if (existingForDiscord.exists) {
      const existingUid = existingForDiscord.data()?.uid;
      if (existingUid && existingUid !== uid && !force) {
        throw new HttpsError(
          "already-exists",
          "This Discord account is already linked to another ShardStash user.",
        );
      }
    }

    const userLinksQuery = db.collection("discordLinks").where("uid", "==", uid).limit(1);
    const userLinksSnap = await tx.get(userLinksQuery);
    let priorDiscordUserId = null;
    if (!userLinksSnap.empty) {
      const priorDoc = userLinksSnap.docs[0];
      if (priorDoc.id !== discordUserId) {
        if (!force) {
          throw new HttpsError(
            "already-exists",
            "Your ShardStash account is already linked to a different Discord account.",
          );
        }
        priorDiscordUserId = priorDoc.id;
      }
    }

    tx.set(existingForDiscordRef, {
      uid,
      discordUsername,
      linkedAt: FieldValue.serverTimestamp(),
    });
    tx.update(tokenRef, { used: true, usedAt: FieldValue.serverTimestamp(), uid });
    if (priorDiscordUserId) {
      tx.delete(db.collection("discordLinks").doc(priorDiscordUserId));
    }
  });

  return {
    linked: true,
    discordUserId,
    discordUsername,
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
  const db = adminFirestore.getFirestore();
  const snap = await db.collection("discordLinkTokens").doc(token).get();
  const { discordUserId, discordUsername } = readLinkTokenData(snap);
  return { discordUserId, discordUsername };
}

async function getDiscordLinkStatusHandler(request) {
  const uid = uidOrEmpty(request.auth?.uid);
  if (!uid) {
    throw new HttpsError("unauthenticated", "You must be signed in.");
  }
  const db = adminFirestore.getFirestore();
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
  const db = adminFirestore.getFirestore();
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
