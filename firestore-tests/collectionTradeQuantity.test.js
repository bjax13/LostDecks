const test = require("node:test");
const fs = require("node:fs");
const path = require("node:path");
const { deepStrictEqual, strictEqual } = require("node:assert");
const { initializeTestEnvironment } = require("@firebase/rules-unit-testing");
const firestoreApi = require("firebase/firestore");
const { collection, doc, getDoc, getDocs, query, setDoc, where, Timestamp } = firestoreApi;

const RULES_PATH = path.join(__dirname, "..", "firestore.rules");

/** @type {import("@firebase/rules-unit-testing").RulesTestEnvironment} */
let testEnv;

const OWNER = "owner-uid";
const SKU = "LT24-ELS-01-DUN";

function entry(overrides = {}) {
  return {
    ownerUid: OWNER,
    skuId: SKU,
    quantity: 1,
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

async function loadWriteHelper() {
  const { createSetCollectionTradeQuantityWrite } = await import(
    "../frontend/src/lib/setCollectionTradeQuantity.js"
  );
  return createSetCollectionTradeQuantityWrite(firestoreApi);
}

test("setCollectionTradeQuantityWrite uses client transactions and keeps targeted duplicate", async () => {
  const db = testEnv.authenticatedContext(OWNER).firestore();
  await setDoc(doc(db, "collections/qa-a"), entry({ quantity: 2 }));
  await setDoc(doc(db, "collections/qa-b"), entry({ quantity: 1 }));
  await setDoc(doc(db, "collections/qa-c"), entry({ quantity: 1 }));

  const setCollectionTradeQuantityWrite = await loadWriteHelper();

  await setCollectionTradeQuantityWrite(db, {
    ownerUid: OWNER,
    documentId: "qa-c",
    skuId: SKU,
    tradeQuantity: 0,
  });

  let remaining = await getDocs(
    query(collection(db, "collections"), where("ownerUid", "==", OWNER), where("skuId", "==", SKU)),
  );
  deepStrictEqual(remaining.docs.map((row) => row.id).sort(), ["qa-c"]);
  strictEqual((await getDoc(doc(db, "collections/qa-c"))).data().tradeQuantity, 0);

  await setDoc(doc(db, "collections/qa-a"), entry({ quantity: 2 }));
  await setDoc(doc(db, "collections/qa-b"), entry({ quantity: 1 }));

  await setCollectionTradeQuantityWrite(db, {
    ownerUid: OWNER,
    documentId: "qa-b",
    skuId: SKU,
    tradeQuantity: 1,
  });

  remaining = await getDocs(
    query(collection(db, "collections"), where("ownerUid", "==", OWNER), where("skuId", "==", SKU)),
  );
  deepStrictEqual(
    remaining.docs.map((row) => row.id),
    ["qa-b"],
  );
  const qaB = (await getDoc(doc(db, "collections/qa-b"))).data();
  strictEqual(qaB.quantity, 1);
  strictEqual(qaB.tradeQuantity, 1);

  await setCollectionTradeQuantityWrite(db, {
    ownerUid: OWNER,
    documentId: "qa-b",
    skuId: SKU,
    reset: true,
  });

  const qaBAfterReset = (await getDoc(doc(db, "collections/qa-b"))).data();
  strictEqual(qaBAfterReset.tradeQuantity, undefined);
});
