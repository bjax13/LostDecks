import { collection, getDocs, limit, query, startAfter } from "firebase/firestore";
import { db } from "../../../lib/firebase";

export const COLLECTION_ENTRIES_PAGE_SIZE = 500;

/** @deprecated Use COLLECTION_ENTRIES_PAGE_SIZE */
export const COLLECTION_DEPTH_PAGE_SIZE = COLLECTION_ENTRIES_PAGE_SIZE;

/**
 * One-shot, paginated read of every collection entry (site admins only via rules).
 * @returns {Promise<Array<Record<string, unknown>>>}
 */
export async function fetchAllCollectionEntries(pageSize = COLLECTION_ENTRIES_PAGE_SIZE) {
  if (!db) {
    return [];
  }

  const collectionRef = collection(db, "collections");
  const allEntries = [];
  let lastDoc = null;

  for (;;) {
    const pageQuery = lastDoc
      ? query(collectionRef, startAfter(lastDoc), limit(pageSize))
      : query(collectionRef, limit(pageSize));

    const snapshot = await getDocs(pageQuery);
    if (snapshot.empty) {
      break;
    }

    for (const snapshotDoc of snapshot.docs) {
      allEntries.push({ ...snapshotDoc.data(), id: snapshotDoc.id });
    }

    if (snapshot.size < pageSize) {
      break;
    }
    lastDoc = snapshot.docs[snapshot.docs.length - 1];
  }

  return allEntries;
}
