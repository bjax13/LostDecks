/**
 * After `npm run seed:local:wipe`, creates a live public share for mobile screenshots.
 * Requires Auth + Firestore emulators (project storydeck-16).
 */
import { createRequire } from "node:module";

const require = createRequire(new URL("../../functions/package.json", import.meta.url));
const admin = require("firebase-admin");

const SHARE_ID = "mobilescreens";
const EMAIL = "collector.one@example.com";

process.env.FIREBASE_AUTH_EMULATOR_HOST ||= "127.0.0.1:9099";
process.env.FIRESTORE_EMULATOR_HOST ||= "127.0.0.1:8080";

if (!admin.apps.length) {
  admin.initializeApp({ projectId: "storydeck-16" });
}

const db = admin.firestore();
const auth = admin.auth();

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
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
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
