"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { verifyDiscordRequestSignature, ed25519PublicKey } = require("./verifySignature");

function signBody({ privateKey, timestamp, body }) {
  const message = Buffer.concat([Buffer.from(timestamp, "utf8"), body]);
  return crypto.sign(null, message, privateKey).toString("hex");
}

test("verifyDiscordRequestSignature accepts valid Ed25519 signatures", () => {
  const { privateKey, publicKey } = crypto.generateKeyPairSync("ed25519");
  const rawPublic = publicKey.export({ type: "spki", format: "der" }).subarray(-32);
  const publicKeyHex = rawPublic.toString("hex");
  const timestamp = String(Math.floor(Date.now() / 1000));
  const rawBody = Buffer.from('{"type":1}', "utf8");
  const signature = signBody({ privateKey, timestamp, body: rawBody });

  assert.ok(
    verifyDiscordRequestSignature({ timestamp, signature, rawBody, publicKeyHex }),
    "expected signature to verify",
  );
});

test("verifyDiscordRequestSignature rejects tampered bodies", () => {
  const { privateKey, publicKey } = crypto.generateKeyPairSync("ed25519");
  const rawPublic = publicKey.export({ type: "spki", format: "der" }).subarray(-32);
  const publicKeyHex = rawPublic.toString("hex");
  const timestamp = "1700000000";
  const rawBody = Buffer.from('{"type":1}', "utf8");
  const signature = signBody({ privateKey, timestamp, body: rawBody });

  const tampered = Buffer.from('{"type":2}', "utf8");
  assert.equal(
    verifyDiscordRequestSignature({ timestamp, signature, rawBody: tampered, publicKeyHex }),
    false,
  );
});

test("ed25519PublicKey rejects wrong length keys", () => {
  assert.equal(ed25519PublicKey("abcd"), null);
});
