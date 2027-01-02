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
const GROUP_TOTAL = 4;

function entry(overrides = {}) {
  return {
    ownerUid: OWNER,
    skuId: SKU,
    quantity: 1,
    updatedAt: Timestamp.now(),
    ...overrides,
  };
}

async function seedQaGroup(db) {
  await setDoc(doc(db, "collections/qa-a"), entry({ quantity: 1 }));
  await setDoc(doc(db, "collections/qa-b"), entry({ quantity: 2 }));
  await setDoc(doc(db, "collections/qa-c"), entry({ quantity: 1 }));
}

async function loadWriteHelper() {
  const { createSetCollectionTradeQuantityWrite } = await import(
    "../frontend/src/lib/setCollectionTradeQuantity.js"
  );
  return createSetCollectionTradeQuantityWrite(firestoreApi);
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

test("setCollectionTradeQuantityWrite consolidates duplicate quantities onto the keeper", async () => {
  const db = testEnv.authenticatedContext(OWNER).firestore();
  await seedQaGroup(db);
  const setCollectionTradeQuantityWrite = await loadWriteHelper();

  await setCollectionTradeQuantityWrite(db, {
    ownerUid: OWNER,
    documentId: "qa-c",
    skuId: SKU,
    tradeQuantity: 1,
  });

  let remaining = await getDocs(
    query(collection(db, "collections"), where("ownerUid", "==", OWNER), where("skuId", "==", SKU)),
  );
  deepStrictEqual(
    remaining.docs.map((row) => row.id),
    ["qa-c"],
  );
  let keeper = (await getDoc(doc(db, "collections/qa-c"))).data();
  strictEqual(keeper.quantity, GROUP_TOTAL);
  strictEqual(keeper.tradeQuantity, 1);

  await testEnv.clearFirestore();
  await seedQaGroup(db);
  await setCollectionTradeQuantityWrite(db, {
    ownerUid: OWNER,
    documentId: "qa-b",
    skuId: SKU,
    tradeQuantity: 2,
  });

  remaining = await getDocs(
    query(collection(db, "collections"), where("ownerUid", "==", OWNER), where("skuId", "==", SKU)),
  );
  deepStrictEqual(
    remaining.docs.map((row) => row.id),
    ["qa-b"],
  );
  keeper = (await getDoc(doc(db, "collections/qa-b"))).data();
  strictEqual(keeper.quantity, GROUP_TOTAL);
  strictEqual(keeper.tradeQuantity, 2);

  await testEnv.clearFirestore();
  await seedQaGroup(db);
  await setCollectionTradeQuantityWrite(db, {
    ownerUid: OWNER,
    documentId: "qa-c",
    skuId: SKU,
    tradeQuantity: 1,
  });
  await setCollectionTradeQuantityWrite(db, {
    ownerUid: OWNER,
    documentId: "qa-c",
    skuId: SKU,
    reset: true,
  });

  keeper = (await getDoc(doc(db, "collections/qa-c"))).data();
  strictEqual(keeper.quantity, GROUP_TOTAL);
  strictEqual(keeper.tradeQuantity, undefined);

  await testEnv.clearFirestore();
  await seedQaGroup(db);
  await setCollectionTradeQuantityWrite(db, {
    ownerUid: OWNER,
    documentId: "qa-c",
    skuId: SKU,
    tradeQuantity: 3,
  });

  keeper = (await getDoc(doc(db, "collections/qa-c"))).data();
  strictEqual(keeper.quantity, GROUP_TOTAL);
  strictEqual(keeper.tradeQuantity, 3);
});

test("setCollectionTradeQuantityWrite preserves UFT flag from duplicate when keeper is unflagged", async () => {
  const db = testEnv.authenticatedContext(OWNER).firestore();
  await setDoc(doc(db, "collections/qa-keeper"), entry({ quantity: 1 }));
  await setDoc(
    doc(db, "collections/qa-dupe"),
    entry({ quantity: 1, tradeFlag: "uft", tradeQuantity: 1 }),
  );
  const setCollectionTradeQuantityWrite = await loadWriteHelper();

  await setCollectionTradeQuantityWrite(db, {
    ownerUid: OWNER,
    documentId: "qa-keeper",
    skuId: SKU,
    tradeQuantity: 1,
  });

  const remaining = await getDocs(
    query(collection(db, "collections"), where("ownerUid", "==", OWNER), where("skuId", "==", SKU)),
  );
  strictEqual(remaining.docs.length, 1);
  const data = remaining.docs[0].data();
  strictEqual(data.quantity, 2);
  strictEqual(data.tradeFlag, "uft");
  strictEqual(data.tradeQuantity, 1);
});
