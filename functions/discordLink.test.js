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
