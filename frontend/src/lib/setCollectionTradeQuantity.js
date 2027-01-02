import { pickExplicitTradeQuantityFromDocs } from "./tradeableCount.js";
import { normalizeTradeFlag } from "./tradeFlag.js";

export const COLLECTIONS_PATH = "collections";

function normalizeQuantity(value) {
  if (typeof value === "number" && Number.isFinite(value)) {
    return Math.max(0, Math.floor(value));
  }
  return 0;
}

function sumQuantities(existingDocs) {
  let summedQuantity = 0;
  for (const existingDoc of existingDocs) {
    summedQuantity += normalizeQuantity(existingDoc.data()?.quantity);
  }
  return summedQuantity;
}

function readGroupTradeFlag(existingDocs) {
  let flag = null;
  for (const existingDoc of existingDocs) {
    const next = normalizeTradeFlag(existingDoc.data()?.tradeFlag);
    if (next === "iso") return "iso";
    if (next) flag = next;
  }
  return flag;
}

function deleteExtraDocsInTransaction(existingDocs, { keepId, transaction }) {
  const keeperId = keepId ?? existingDocs[0]?.id;
  for (const docSnap of existingDocs) {
    if (!docSnap?.ref || docSnap.id === keeperId) {
      continue;
    }
    transaction.delete(docSnap.ref);
  }
}

/**
 * @param {typeof import("firebase/firestore")} api
 */
export function createSetCollectionTradeQuantityWrite(api) {
  const { collection, deleteField, getDocs, query, runTransaction, serverTimestamp, where } = api;

  /**
   * Set or reset per-SKU for-trade count on a specific collection document.
   * Client SDK transactions only support document reads: query with getDocs first,
   * then transaction.get each ref before write.
   *
   * @param {import("firebase/firestore").Firestore} firestore
   * @param {{ ownerUid: string, documentId: string, skuId: string, tradeQuantity?: number, reset?: boolean }} params
   */
  const writeOnce = async (firestore, params) => {
    const { ownerUid, documentId, skuId, tradeQuantity, reset = false } = params;
    if (!ownerUid || !documentId || !skuId) {
      throw new Error("A collection entry id and skuId are required.");
    }

    const collectionRef = collection(firestore, COLLECTIONS_PATH);
    const existingQuery = query(
      collectionRef,
      where("ownerUid", "==", ownerUid),
      where("skuId", "==", skuId),
    );
    const listSnapshot = await getDocs(existingQuery);
    const docRefs = listSnapshot.docs.map((docSnap) => docSnap.ref);

    /** @type {{ ownerUid: string, skuId: string, quantity: number, tradeQuantity?: number, reset?: boolean, keeperId: string } | undefined} */
    let result;
    await runTransaction(firestore, async (transaction) => {
      const existingDocs = [];
      for (const docRef of docRefs) {
        const freshSnap = await transaction.get(docRef);
        if (freshSnap.exists()) {
          existingDocs.push(freshSnap);
        }
      }

      const keeper =
        existingDocs.find((existingDoc) => existingDoc.id === documentId) ?? existingDocs[0];
      if (!keeper) {
        throw new Error("This item is not in your collection.");
      }

      const quantity = sumQuantities(existingDocs);
      if (quantity <= 0) {
        throw new Error("Own at least one copy before setting a for-trade count.");
      }

      const tradeFlag = readGroupTradeFlag(existingDocs);
      if (tradeFlag === "iso" && !reset && typeof tradeQuantity === "number" && tradeQuantity > 0) {
        throw new Error("Remove ISO before offering copies for trade.");
      }

      const updatePayload = {
        updatedAt: serverTimestamp(),
        // Sum duplicate rows onto the keeper so quantity matches rules and returned total.
        quantity,
      };
      if (reset) {
        updatePayload.tradeQuantity = deleteField();
      } else if (typeof tradeQuantity !== "number" || !Number.isFinite(tradeQuantity)) {
        throw new Error("For-trade count must be a whole number.");
      } else {
        const nextCount = Math.floor(tradeQuantity);
        if (nextCount < 0 || nextCount > 999) {
          throw new Error("For-trade count must be between 0 and 999.");
        }
        if (nextCount > quantity) {
          throw new Error(`You only own ${quantity}. Lower the for-trade count.`);
        }
        updatePayload.tradeQuantity = nextCount;
      }

      const consolidatingDuplicates = existingDocs.length > 1;
      transaction.update(keeper.ref, updatePayload);
      if (consolidatingDuplicates) {
        deleteExtraDocsInTransaction(existingDocs, { keepId: keeper.id, transaction });
      }

      result = {
        ownerUid,
        skuId,
        quantity,
        tradeQuantity: reset ? undefined : updatePayload.tradeQuantity,
        reset,
        keeperId: keeper.id,
      };
    });

    return /** @type {NonNullable<typeof result>} */ (result);
  };

  /**
   * Pre-transaction `getDocs` can miss a duplicate added concurrently; re-run once if dupes remain.
   */
  return async function setCollectionTradeQuantityWrite(firestore, params, options = {}) {
    const attempt = options.attempt ?? 0;
    const result = await writeOnce(firestore, params);
    if (attempt >= 1) {
      return result;
    }
    const postSnapshot = await getDocs(
      query(
        collection(firestore, COLLECTIONS_PATH),
        where("ownerUid", "==", params.ownerUid),
        where("skuId", "==", params.skuId),
      ),
    );
    if (postSnapshot.docs.length > 1) {
      return setCollectionTradeQuantityWrite(
        firestore,
        { ...params, documentId: result.keeperId ?? params.documentId },
        { attempt: attempt + 1 },
      );
    }
    return result;
  };
}

let defaultWriterPromise;

async function getDefaultWriter() {
  if (!defaultWriterPromise) {
    defaultWriterPromise = import("firebase/firestore").then((api) =>
      createSetCollectionTradeQuantityWrite(api),
    );
  }
  return defaultWriterPromise;
}

/**
 * @param {import("firebase/firestore").Firestore} firestore
 * @param {Parameters<ReturnType<typeof createSetCollectionTradeQuantityWrite>>[1]} params
 * @param {{ attempt?: number }} [options]
 */
export async function setCollectionTradeQuantityWrite(firestore, params, options = {}) {
  const write = await getDefaultWriter();
  return write(firestore, params, options);
}

/** @internal exposed for tests */
export function pickExplicitFromDocSnaps(existingDocs) {
  const docs = existingDocs.map((existingDoc) => ({
    id: existingDoc.id,
    ...existingDoc.data(),
  }));
  return pickExplicitTradeQuantityFromDocs(docs);
}
