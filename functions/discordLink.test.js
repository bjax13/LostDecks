"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const adminFirestore = require("firebase-admin/firestore");
const { Timestamp } = adminFirestore;
const { __test } = require("./discordLink");

const originalGetFirestore = adminFirestore.getFirestore;

function validTokenSnap() {
  return {
    exists: true,
    data: () => ({
      used: false,
      discordUserId: "discord-new",
      discordUsername: "kaladin",
      expiresAt: Timestamp.fromDate(new Date(Date.now() + 60_000)),
    }),
  };
}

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

test("completeDiscordLinkHandler redeems token in a single transaction", async () => {
  const token = "c".repeat(64);
  let transactionCalls = 0;
  const txOps = [];
  const tokenRef = { collection: "discordLinkTokens", id: token };
  const linkRef = { collection: "discordLinks", id: "discord-new" };

  const db = {
    collection(name) {
      return {
        doc(id) {
          return { collection: name, id };
        },
        where(field, op, value) {
          return {
            collection: name,
            field,
            op,
            value,
            limit() {
              return this;
            },
          };
        },
      };
    },
    async runTransaction(fn) {
      transactionCalls += 1;
      const tx = {
        async get(ref) {
          if (ref.collection === "discordLinkTokens") {
            return validTokenSnap();
          }
          if (ref.collection === "discordLinks" && ref.id === "discord-new") {
            return { exists: false };
          }
          if (ref.collection === "discordLinks" && ref.field === "uid") {
            return { empty: true, docs: [] };
          }
          throw new Error(`unexpected tx.get ${JSON.stringify(ref)}`);
        },
        set(ref, data) {
          txOps.push(["set", ref, data]);
        },
        update(ref, data) {
          txOps.push(["update", ref, data]);
        },
        delete(ref) {
          txOps.push(["delete", ref]);
        },
      };
      return fn(tx);
    },
  };

  adminFirestore.getFirestore = () => db;

  try {
    const result = await __test.completeDiscordLinkHandler({
      auth: { uid: "uid-42" },
      data: { token },
    });
    assert.equal(transactionCalls, 1);
    assert.equal(result.discordUserId, "discord-new");
    assert.ok(txOps.some(([op, ref]) => op === "update" && ref.id === token));
    assert.ok(txOps.some(([op, ref]) => op === "set" && ref.id === "discord-new"));
  } finally {
    adminFirestore.getFirestore = originalGetFirestore;
  }
});
