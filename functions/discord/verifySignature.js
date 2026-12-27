"use strict";

const crypto = require("node:crypto");

const ED25519_SPKI_PREFIX = Buffer.from("302a300506032b6570032100", "hex");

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
 * @param {{ timestamp: string, signature: string, rawBody: Buffer, publicKeyHex: string }} input
 */
function verifyDiscordRequestSignature({ timestamp, signature, rawBody, publicKeyHex }) {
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
  verifyDiscordRequestSignature,
  ed25519PublicKey,
};
