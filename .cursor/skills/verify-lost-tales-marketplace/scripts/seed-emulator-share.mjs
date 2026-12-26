#!/usr/bin/env node
/**
 * Skill-owned public-share seed for verification.
 *
 * Product `mobile/scripts/seed-emulator-share.mjs` still calls the Firebase Admin
 * namespace API (`admin.apps`). firebase-admin 14 only exposes modular entry
 * points, so launch seeds `shares/mobilescreens` here instead.
 *
 * Requires Auth + Firestore emulators (project storydeck-16).
 */
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, "../../../..");
const require = createRequire(path.join(repoRoot, "functions/package.json"));
const { initializeApp, getApps } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { FieldValue, getFirestore } = require("firebase-admin/firestore");

const SHARE_ID = "mobilescreens";
const EMAIL = "collector.one@example.com";

process.env.FIREBASE_AUTH_EMULATOR_HOST ||= "127.0.0.1:9099";
process.env.FIRESTORE_EMULATOR_HOST ||= "127.0.0.1:8080";

if (!getApps().length) {
  initializeApp({ projectId: "storydeck-16" });
}

const db = getFirestore();
const auth = getAuth();

async function main() {
  const user = await auth.getUserByEmail(EMAIL);
  await db
    .collection("shares")
    .doc(SHARE_ID)
    .set({
      ownerUid: user.uid,
      displayName: user.displayName || "Collector One",
      iso: "LT24-ELS-02-DUN",
      uft: "LT24-ELS-01-DUN:2,LT24-ELS-03-DUN:1",
      updatedAt: FieldValue.serverTimestamp(),
      version: 2,
      region: "US-CA",
      discordHandle: "collector-one",
    });

  await db
    .collection("userPreferences")
    .doc(user.uid)
    .set(
      {
        publicShareId: SHARE_ID,
        matchCountry: "US",
        matchRegion: "CA",
        matchLanes: { dun: true, foil: true, pins: true },
        matchKeep: { dun: 1, foil: 1, pins: 1 },
        matchContactSharing: "trueEmail",
        matchingOptOut: false,
      },
      { merge: true },
    );

  console.log(`Seeded shares/${SHARE_ID} for ${EMAIL}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
