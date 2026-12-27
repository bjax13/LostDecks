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
  const nowMs = Date.UTC(2024, 0, 15, 12, 0, 0);
  const timestamp = String(Math.floor(nowMs / 1000));
  const rawBody = Buffer.from('{"type":1}', "utf8");
  const signature = signBody({ privateKey, timestamp, body: rawBody });

  const tampered = Buffer.from('{"type":2}', "utf8");
  assert.equal(
    verifyDiscordRequestSignature({
      timestamp,
      signature,
      rawBody: tampered,
      publicKeyHex,
      nowMs,
    }),
    false,
  );
});

test("verifyDiscordRequestSignature rejects stale timestamps", () => {
  const { privateKey, publicKey } = crypto.generateKeyPairSync("ed25519");
  const rawPublic = publicKey.export({ type: "spki", format: "der" }).subarray(-32);
  const publicKeyHex = rawPublic.toString("hex");
  const nowMs = Date.UTC(2024, 0, 15, 12, 0, 0);
  const timestamp = String(Math.floor(nowMs / 1000) - 60 * 10);
  const rawBody = Buffer.from('{"type":1}', "utf8");
  const signature = signBody({ privateKey, timestamp, body: rawBody });

  assert.equal(
    verifyDiscordRequestSignature({ timestamp, signature, rawBody, publicKeyHex, nowMs }),
    false,
  );
});

test("ed25519PublicKey rejects wrong length keys", () => {
  assert.equal(ed25519PublicKey("abcd"), null);
});
