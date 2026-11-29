const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} = require("@firebase/rules-unit-testing");
const {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
  Timestamp,
} = require("firebase/firestore");

const RULES_PATH = path.join(__dirname, "..", "firestore.rules");

/** @type {import("@firebase/rules-unit-testing").RulesTestEnvironment} */
let testEnv;

const OWNER = "owner-uid";
const OTHER = "other-uid";
const ADMIN = "admin-uid";

function validEntry(overrides = {}) {
  return {
    ownerUid: OWNER,
    skuId: "LT24-ELS-01-DUN",
    quantity: 0,
    tradeFlag: "iso",
    updatedAt: Timestamp.now(),
    ...overrides,
  };
}

test.before(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: "storydeck-16",
    firestore: {
      rules: fs.readFileSync(RULES_PATH, "utf8"),
    },
  });
});

test.after(async () => {
  if (testEnv) {
    await testEnv.cleanup();
  }
});

test.beforeEach(async () => {
  await testEnv.clearFirestore();
});

test("admin cannot store invalid ISO report exclusions", async () => {
  const adminDb = testEnv.authenticatedContext(ADMIN, { admin: true }).firestore();
  await assertFails(
    setDoc(doc(adminDb, "config/adminReports"), {
      isoReportExcludedUids: [1, "valid-uid"],
    }),
  );
  await assertFails(
    setDoc(doc(adminDb, "config/adminReports"), {
      isoReportExcludedUids: { "valid-uid": "yes" },
    }),
  );
  const longUid = "x".repeat(200);
  await assertFails(
    setDoc(doc(adminDb, "config/adminReports"), {
      isoReportExcludedUids: { [longUid]: true },
    }),
  );
});

test("site admin can read and update ISO report exclusions", async () => {
  const adminDb = testEnv.authenticatedContext(ADMIN, { admin: true }).firestore();
  await assertSucceeds(
    setDoc(doc(adminDb, "config/adminReports"), {
      isoReportExcludedUids: { "spam-uid": true },
    }),
  );
  await assertSucceeds(getDoc(doc(adminDb, "config/adminReports")));
  await assertSucceeds(
    setDoc(
      doc(adminDb, "config/adminReports"),
      { isoReportExcludedUids: { "another-uid": true } },
      { merge: true },
    ),
  );
});

test("non-admin cannot read or write ISO report exclusions", async () => {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), "config/adminReports"), {
      isoReportExcludedUids: { "spam-uid": true },
    });
  });

  const ownerDb = testEnv.authenticatedContext(OWNER).firestore();
  const otherDb = testEnv.authenticatedContext(OTHER).firestore();
  await assertFails(getDoc(doc(ownerDb, "config/adminReports")));
  await assertFails(getDoc(doc(otherDb, "config/adminReports")));
  await assertFails(
    setDoc(doc(ownerDb, "config/adminReports"), { isoReportExcludedUids: { nope: true } }),
  );
});

test("admin can query ISO collection entries across owners; non-admin only sees their own", async () => {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, "collections/owner-iso"), validEntry());
    await setDoc(
      doc(db, "collections/other-iso"),
      validEntry({ ownerUid: OTHER, skuId: "LT24-ELS-02-DUN" }),
    );
  });

  const adminDb = testEnv.authenticatedContext(ADMIN, { admin: true }).firestore();
  const adminSnapshot = await assertSucceeds(
    getDocs(query(collection(adminDb, "collections"), where("tradeFlag", "==", "iso"))),
  );
  assert.equal(adminSnapshot.size, 2);

  const ownerDb = testEnv.authenticatedContext(OWNER).firestore();
  await assertFails(
    getDocs(query(collection(ownerDb, "collections"), where("tradeFlag", "==", "iso"))),
  );
  const ownerSnapshot = await assertSucceeds(
    getDocs(
      query(
        collection(ownerDb, "collections"),
        where("ownerUid", "==", OWNER),
        where("tradeFlag", "==", "iso"),
      ),
    ),
  );
  assert.equal(ownerSnapshot.size, 1);
  assert.equal(ownerSnapshot.docs[0].data().ownerUid, OWNER);
});

test("admin can query owned collection entries (quantity > 0); non-admin cannot", async () => {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, "collections/owner-owned"), validEntry({ quantity: 2, tradeFlag: null }));
    await setDoc(
      doc(db, "collections/other-owned"),
      validEntry({ ownerUid: OTHER, skuId: "LT24-ELS-02-DUN", quantity: 1, tradeFlag: null }),
    );
    await setDoc(doc(db, "collections/owner-zero"), validEntry({ quantity: 0, tradeFlag: null }));
  });

  const adminDb = testEnv.authenticatedContext(ADMIN, { admin: true }).firestore();
  const adminSnapshot = await assertSucceeds(
    getDocs(query(collection(adminDb, "collections"), where("quantity", ">", 0))),
  );
  assert.equal(adminSnapshot.size, 2);

  const ownerDb = testEnv.authenticatedContext(OWNER).firestore();
  await assertFails(getDocs(query(collection(ownerDb, "collections"), where("quantity", ">", 0))));
});
