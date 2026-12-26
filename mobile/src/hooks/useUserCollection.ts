import { collection, getDocs, onSnapshot, query, where } from "firebase/firestore";
import { useCallback, useEffect, useRef, useState } from "react";
import { db } from "../lib/firebase";
import type { CollectionEntry, UserCollectionStatus } from "../types/collection";
import { serverConfirmedAfterFirestoreRead } from "./collectionServerConfirmed";

function createInitialState(ownerUid: string | null | undefined) {
  if (!ownerUid) {
    return {
      entries: [] as CollectionEntry[],
      status: "idle" as UserCollectionStatus,
      error: null as Error | null,
      serverConfirmed: false,
    };
  }
  return {
    entries: [] as CollectionEntry[],
    status: "loading" as UserCollectionStatus,
    error: null as Error | null,
    serverConfirmed: false,
  };
}

export function useUserCollection(ownerUid: string | null | undefined) {
  const subscribedOwnerUidRef = useRef<string | null>(null);
  const [{ entries, status, error, serverConfirmed }, setState] = useState(() =>
    createInitialState(ownerUid),
  );

  useEffect(() => {
    if (!ownerUid || !db) {
      subscribedOwnerUidRef.current = null;
      setState({ entries: [], status: "idle", error: null, serverConfirmed: false });
      return undefined;
    }

    const ownerChanged = subscribedOwnerUidRef.current !== ownerUid;
    subscribedOwnerUidRef.current = ownerUid;

    if (ownerChanged) {
      setState({ entries: [], status: "loading", error: null, serverConfirmed: false });
    }

    const collectionRef = collection(db, "collections");
    const collectionQuery = query(collectionRef, where("ownerUid", "==", ownerUid));

    const unsubscribe = onSnapshot(
      collectionQuery,
      { includeMetadataChanges: true },
      (snapshot) => {
        const nextEntries = snapshot.docs.map(
          (docSnap) =>
            ({
              ...docSnap.data(),
              id: docSnap.id,
            }) as CollectionEntry,
        );
        setState((previous) => ({
          entries: nextEntries,
          status: "ready",
          error: null,
          serverConfirmed: serverConfirmedAfterFirestoreRead(
            previous.serverConfirmed,
            snapshot.metadata,
          ),
        }));
      },
      (err) => {
        console.error("Failed to load collection entries", err);
        setState((previous) => ({
          entries: previous.entries,
          status: "error",
          error: err as Error,
          serverConfirmed: previous.serverConfirmed,
        }));
      },
    );

    return () => unsubscribe();
  }, [ownerUid]);

  const reload = useCallback(async () => {
    if (!ownerUid || !db) {
      return;
    }
    setState((previous) => ({
      ...previous,
      status: "loading",
      error: null,
    }));
    try {
      const collectionRef = collection(db, "collections");
      const collectionQuery = query(collectionRef, where("ownerUid", "==", ownerUid));
      const snapshot = await getDocs(collectionQuery);
      const nextEntries = snapshot.docs.map(
        (docSnap) =>
          ({
            ...docSnap.data(),
            id: docSnap.id,
          }) as CollectionEntry,
      );
      setState((previous) => ({
        entries: nextEntries,
        status: "ready",
        error: null,
        serverConfirmed: serverConfirmedAfterFirestoreRead(
          previous.serverConfirmed,
          snapshot.metadata,
        ),
      }));
    } catch (err) {
      console.error("Failed to reload collection entries", err);
      setState((previous) => ({
        ...previous,
        status: "error",
        error: err as Error,
        serverConfirmed: previous.serverConfirmed,
      }));
    }
  }, [ownerUid]);

  return { entries, status, error, serverConfirmed, reload };
}
