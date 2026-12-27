"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { __test } = require("./interactions");

function sign({ privateKey, timestamp, body }) {
  const message = Buffer.concat([Buffer.from(timestamp, "utf8"), body]);
  return crypto.sign(null, message, privateKey).toString("hex");
}

test("handleDiscordInteraction responds to PING with PONG", async () => {
  const { privateKey, publicKey } = crypto.generateKeyPairSync("ed25519");
  const publicKeyHex = publicKey
    .export({ type: "spki", format: "der" })
    .subarray(-32)
    .toString("hex");
  const timestamp = String(Math.floor(Date.now() / 1000));
  const rawBody = Buffer.from(JSON.stringify({ type: 1 }), "utf8");

  const req = {
    method: "POST",
    rawBody,
    body: JSON.parse(rawBody.toString()),
    get(header) {
      if (header === "X-Signature-Timestamp") {
        return timestamp;
      }
      if (header === "X-Signature-Ed25519") {
        return sign({ privateKey, timestamp, body: rawBody });
      }
      return undefined;
    },
  };

  let statusCode = 0;
  let payload = null;
  const res = {
    status(code) {
      statusCode = code;
      return this;
    },
    send(body) {
      payload = body;
      return this;
    },
    json(data) {
      payload = data;
      return this;
    },
    headersSent: false,
  };

  await __test.handleDiscordInteraction(req, res, publicKeyHex);
  assert.equal(statusCode, 200);
  assert.deepEqual(payload, { type: 1 });
});

test("handleDiscordInteraction returns 401 for invalid signatures", async () => {
  const req = {
    rawBody: Buffer.from("{}"),
    get() {
      return "deadbeef";
    },
  };
  let statusCode = 0;
  const res = {
    status(code) {
      statusCode = code;
      return this;
    },
    send() {
      return this;
    },
    headersSent: false,
  };

  await __test.handleDiscordInteraction(req, res, "aa".repeat(32));
  assert.equal(statusCode, 401);
});

test("deliverInteractionResult does not double-write res when deferred follow-up fails", async () => {
  const interaction = { application_id: "app", token: "tok" };
  let jsonCalls = 0;
  const res = {
    headersSent: false,
    status() {
      return this;
    },
    json(payload) {
      jsonCalls += 1;
      assert.equal(payload.type, 5);
      return this;
    },
  };

  const fetchImpl = async (url, init) => {
    if (init?.method === "PATCH") {
      return { ok: true, text: async () => "" };
    }
    return {
      ok: false,
      status: 429,
      text: async () => "rate limited",
    };
  };

  await __test.deliverInteractionResult(
    interaction,
    res,
    { initial: { data: { content: "chunk-1" } }, followUps: ["chunk-2"] },
    fetchImpl,
  );
  assert.equal(jsonCalls, 1);
});
