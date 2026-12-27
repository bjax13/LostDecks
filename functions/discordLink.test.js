"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { Timestamp } = require("firebase-admin/firestore");
const { __test } = require("./discordLink");

test("completeDiscordLinkHandler requires a signed-in user", async () => {
  await assert.rejects(
    () => __test.completeDiscordLinkHandler({ auth: null, data: { token: "a".repeat(64) } }),
    (err) => err.code === "unauthenticated",
  );
});

test("readLinkTokenData returns discord identity from a valid token doc", () => {
  const snap = {
    exists: true,
    data: () => ({
      used: false,
      discordUserId: "discord-99",
      discordUsername: "kaladin",
      expiresAt: Timestamp.fromDate(new Date(Date.now() + 60_000)),
    }),
  };
  const result = __test.readLinkTokenData(snap);
  assert.equal(result.discordUserId, "discord-99");
  assert.equal(result.discordUsername, "kaladin");
  assert.equal(result.data.discordUserId, "discord-99");
  assert.equal(result.data.used, false);
});

test("consumeLinkToken rejects expired tokens", async () => {
  const token = "b".repeat(64);
  const db = {
    collection() {
      return {
        doc() {
          return {
            async get() {
              return {
                exists: true,
                data: () => ({
                  used: false,
                  discordUserId: "123",
                  expiresAt: Timestamp.fromDate(new Date(Date.now() - 60_000)),
                }),
              };
            },
          };
        },
      };
    },
  };

  await assert.rejects(
    () => __test.consumeLinkToken(db, token),
    (err) => err.code === "deadline-exceeded",
  );
});
