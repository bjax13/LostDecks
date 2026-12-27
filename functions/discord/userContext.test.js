"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { FieldValue } = require("firebase-admin/firestore");
const { buildShareSnapshotPayload, refreshUserShare } = require("./userContext");

test("refreshUserShare rejects when share ownerUid does not match linked user", async () => {
  const db = {
    collection(name) {
      if (name === "shares") {
        return {
          doc() {
            return {
              async get() {
                return {
                  exists: true,
                  data: () => ({ ownerUid: "victim-uid" }),
                };
              },
              async update() {
                throw new Error("should not update");
              },
            };
          },
        };
      }
      throw new Error(`unexpected collection ${name}`);
    },
  };

  const result = await refreshUserShare(db, {
    uid: "attacker-uid",
    publicShareId: "share123",
    entries: [],
    matchKeep: { dun: 1, foil: 1, pins: 1 },
    preferences: {},
  });

  assert.deepEqual(result, { ok: false, reason: "not_owner" });
});

test("buildShareSnapshotPayload clears stale discordHandle and region", () => {
  const { docData } = buildShareSnapshotPayload({
    ownerUid: "uid-1",
    displayName: "Collector",
    entries: [],
    matchKeep: { dun: 1, foil: 1, pins: 1 },
    preferences: {},
  });
  assert.equal(docData.discordHandle, FieldValue.delete());
  assert.equal(docData.region, FieldValue.delete());
});
