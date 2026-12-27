"use strict";

const crypto = require("node:crypto");

const ED25519_SPKI_PREFIX = Buffer.from("302a300506032b6570032100", "hex");
/** Discord recommends rejecting interaction signatures older than five minutes. */
const DISCORD_SIGNATURE_MAX_AGE_SECONDS = 5 * 60;

function ed25519PublicKey(hexPublicKey) {
  const keyBytes = Buffer.from(hexPublicKey, "hex");
  if (keyBytes.length !== 32) {
    return null;
  }
  return crypto.createPublicKey({
    key: Buffer.concat([ED25519_SPKI_PREFIX, keyBytes]),
    format: "der",
    type: "spki",
  });
}

/**
 * Verify Discord interaction request signatures (Ed25519).
 * @param {{ timestamp: string, signature: string, rawBody: Buffer, publicKeyHex: string, nowMs?: number }} input
 */
function verifyDiscordRequestSignature({
  timestamp,
  signature,
  rawBody,
  publicKeyHex,
  nowMs = Date.now(),
}) {
  if (
    typeof timestamp !== "string" ||
    !/^\d+$/.test(timestamp) ||
    typeof signature !== "string" ||
    !/^[0-9a-f]+$/i.test(signature) ||
    signature.length !== 128
  ) {
    return false;
  }
  if (!Buffer.isBuffer(rawBody) || typeof publicKeyHex !== "string") {
    return false;
  }

  const timestampSeconds = Number(timestamp);
  if (!Number.isFinite(timestampSeconds)) {
    return false;
  }
  const nowSeconds = Math.floor(nowMs / 1000);
  if (Math.abs(nowSeconds - timestampSeconds) > DISCORD_SIGNATURE_MAX_AGE_SECONDS) {
    return false;
  }

  const key = ed25519PublicKey(publicKeyHex.trim());
  if (!key) {
    return false;
  }

  const message = Buffer.concat([Buffer.from(timestamp, "utf8"), rawBody]);
  let signatureBuffer;
  try {
    signatureBuffer = Buffer.from(signature, "hex");
  } catch {
    return false;
  }

  try {
    return crypto.verify(null, message, key, signatureBuffer);
  } catch {
    return false;
  }
}

module.exports = {
  DISCORD_SIGNATURE_MAX_AGE_SECONDS,
  verifyDiscordRequestSignature,
  ed25519PublicKey,
};
