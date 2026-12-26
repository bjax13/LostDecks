import { collection, onSnapshot, query, where } from "firebase/firestore";
import { useEffect, useState } from "react";
import { getSkuIdsForCollectible } from "../../../data/collectibles";
import { db } from "../../../lib/firebase";

/** @typedef {'idle' | 'loading' | 'ready' | 'error'} CollectibleCollectionStatus */

const idleState = {
  entry: null,
  entries: [],
  status: /** @type {CollectibleCollectionStatus} */ ("idle"),
  error: null,
};

/**
 * @param {{
 *   entry?: object | null,
 *   entries?: object[],
 *   status?: CollectibleCollectionStatus,
 *   error?: unknown,
 * }} [options]
 */
function createState({ entry = null, entries = [], status = "idle", error = null } = {}) {
  return { entry, entries, status, error };
}

/** @internal Visible to tests */
export function willSubscribeToCollection(ownerUid, collectibleId, skuId) {
  if (!ownerUid || (!collectibleId && !skuId)) {
    return false;
  }
  if (skuId) {
    return true;
  }
  if (collectibleId) {
    return getSkuIdsForCollectible(collectibleId).length > 0;
  }
  return false;
}

function createInitialCollectionEntryState(ownerUid, collectibleId, skuId) {
  if (willSubscribeToCollection(ownerUid, collectibleId, skuId)) {
    return createState({ status: "loading" });
  }
  return createState(idleState);
}

function queryForSkuIds(collectionRef, ownerUid, skuIds) {
  if (skuIds.length === 1) {
    return query(collectionRef, where("ownerUid", "==", ownerUid), where("skuId", "==", skuIds[0]));
  }
  return query(collectionRef, where("ownerUid", "==", ownerUid), where("skuId", "in", skuIds));
}

export function useCollectibleCollectionEntry(ownerUid, collectibleId, skuId) {
  const [state, setState] = useState(() =>
    createInitialCollectionEntryState(ownerUid, collectibleId, skuId),
  );

  useEffect(() => {
    if (!ownerUid || (!collectibleId && !skuId)) {
      setState(createState(idleState));
      return undefined;
    }

    setState(createState({ status: "loading" }));

    const collectionRef = collection(db, "collections");

    let collectionQuery;
    const finishSkuIds = collectibleId ? getSkuIdsForCollectible(collectibleId) : [];

    if (collectibleId && finishSkuIds.length > 0) {
      collectionQuery = queryForSkuIds(collectionRef, ownerUid, finishSkuIds);
    } else if (skuId) {
      collectionQuery = query(
        collectionRef,
        where("ownerUid", "==", ownerUid),
        where("skuId", "==", skuId),
      );
    } else if (collectibleId) {
      setState(createState(idleState));
      return undefined;
    } else {
      setState(createState(idleState));
      return undefined;
    }

    const unsubscribe = onSnapshot(
      collectionQuery,
      (snapshot) => {
        /** @type {Array<{ id: string, skuId?: string, quantity?: number }>} */
        const docs = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
        const matchedEntry = skuId
          ? (docs.find((e) => e.skuId === skuId) ?? docs[0] ?? null)
          : (docs[0] ?? null);

        setState({
          entries: docs,
          entry: matchedEntry,
          status: "ready",
          error: null,
        });
      },
      (err) => {
        console.error("Failed to load collection entry", err);
        setState({
          entry: null,
          entries: [],
          status: "error",
          error: err,
        });
      },
    );

    return () => unsubscribe();
  }, [ownerUid, collectibleId, skuId]);

  return {
    entry: state.entry,
    entries: state.entries,
    status: state.status,
    loading: state.status === "loading",
    error: state.error,
  };
}
