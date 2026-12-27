"use strict";

const { FieldValue } = require("firebase-admin/firestore");
const crypto = require("node:crypto");

const TOKEN_TTL_MS = 10 * 60 * 1000;
const LINK_TOKEN_BYTES = 32;

function generateLinkToken() {
  return crypto.randomBytes(LINK_TOKEN_BYTES).toString("hex");
}

async function createDiscordLinkToken(db, { discordUserId, discordUsername }) {
  const token = generateLinkToken();
  const expiresAt = new Date(Date.now() + TOKEN_TTL_MS);
  await db
    .collection("discordLinkTokens")
    .doc(token)
    .set({
      discordUserId,
      discordUsername: discordUsername || "",
      expiresAt,
      used: false,
      createdAt: FieldValue.serverTimestamp(),
    });
  return { token, expiresAt };
}

async function getDiscordLinkForUserId(db, uid) {
  const snapshot = await db.collection("discordLinks").where("uid", "==", uid).limit(1).get();
  if (snapshot.empty) {
    return null;
  }
  const doc = snapshot.docs[0];
  return { discordUserId: doc.id, ...doc.data() };
}

async function getUidForDiscordUser(db, discordUserId) {
  const doc = await db.collection("discordLinks").doc(discordUserId).get();
  if (!doc.exists) {
    return null;
  }
  const data = doc.data();
  return typeof data.uid === "string" ? data.uid : null;
}

async function deleteDiscordLinksForUid(db, uid) {
  const snapshot = await db.collection("discordLinks").where("uid", "==", uid).get();
  if (snapshot.empty) {
    return 0;
  }
  const batch = db.batch();
  for (const doc of snapshot.docs) {
    batch.delete(doc.ref);
  }
  await batch.commit();
  return snapshot.size;
}

module.exports = {
  TOKEN_TTL_MS,
  generateLinkToken,
  createDiscordLinkToken,
  getDiscordLinkForUserId,
  getUidForDiscordUser,
  deleteDiscordLinksForUid,
};
