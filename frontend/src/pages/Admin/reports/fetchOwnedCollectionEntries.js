import { collection, getDocs, limit, query, startAfter, where } from "firebase/firestore";
import { db } from "../../../lib/firebase";

export const OWNED_COLLECTION_PAGE_SIZE = 500;

/**
 * One-shot, paginated read of collection entries with quantity &gt; 0.
 * @returns {Promise<Array<Record<string, unknown>>>}
 */
export async function fetchAllOwnedCollectionEntries(pageSize = OWNED_COLLECTION_PAGE_SIZE) {
  if (!db) {
    return [];
  }

  const collectionRef = collection(db, "collections");
  const allEntries = [];
  let lastDoc = null;

  for (;;) {
    const pageQuery = lastDoc
      ? query(collectionRef, where("quantity", ">", 0), startAfter(lastDoc), limit(pageSize))
      : query(collectionRef, where("quantity", ">", 0), limit(pageSize));

    const snapshot = await getDocs(pageQuery);
    if (snapshot.empty) {
      break;
    }

    for (const snapshotDoc of snapshot.docs) {
      allEntries.push(snapshotDoc.data());
    }

    if (snapshot.size < pageSize) {
      break;
    }
    lastDoc = snapshot.docs[snapshot.docs.length - 1];
  }

  return allEntries;
}
