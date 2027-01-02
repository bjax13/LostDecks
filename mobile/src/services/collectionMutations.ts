import type { User } from "firebase/auth";
import {
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  type doc,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from "firebase/firestore";
import { isRetiredPinId, resolveSkuId } from "../data/collectibles";
import { MAX_COLLECTION_QUANTITY } from "../lib/collectionLimits";
import { db } from "../lib/firebase";
import {
  clampTradeQuantityForWrite,
  pickExplicitTradeQuantityFromDocs,
} from "../lib/tradeableCount";
import { normalizeTradeFlag } from "../lib/tradeFlag";
import type { CollectibleRecord } from "../types/collectible";
import type { CollectionEntry } from "../types/collection";

const COLLECTIONS_PATH = "collections";

function isPinCollectible(collectible: CollectibleRecord) {
  return collectible?.collectibleType === "pin" || collectible?.category === "pin";
}

export function normalizeQuantity(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) {
    return Math.max(0, Math.floor(value));
  }
  return 0;
}

function requireAuth(user: User | null | undefined): asserts user is User {
  if (!user) {
    const authError = new Error("Authentication required") as Error & { code?: string };
    authError.code = "auth-required";
    throw authError;
  }
}

function resolveTargetSku(card: CollectibleRecord, finish: string | null) {
  if (!card?.id) {
    throw new Error("A valid collectible is required to add to the collection.");
  }
  const pin = isPinCollectible(card);
  if (!pin && !finish) {
    throw new Error("A finish is required (e.g. DUN or FOIL).");
  }
  const skuId = resolveSkuId(card as never, finish as never);
  if (!skuId) {
    throw new Error(pin ? "Invalid pin collectible." : "Invalid card or finish.");
  }
  return { skuId, pin };
}

async function loadExistingDocs(ownerUid: string, skuId: string) {
  if (!db) throw new Error("Firestore is not configured");
  const collectionRef = collection(db, COLLECTIONS_PATH);
  const existingQuery = query(
    collectionRef,
    where("ownerUid", "==", ownerUid),
    where("skuId", "==", skuId),
  );
  const snapshot = await getDocs(existingQuery);
  return { collectionRef, existingDocs: snapshot.docs };
}

function sumQuantities(existingDocs: { data: () => Record<string, unknown> }[]) {
  let summedQuantity = 0;
  for (const existingDoc of existingDocs) {
    summedQuantity += normalizeQuantity(existingDoc.data()?.quantity);
  }
  return summedQuantity;
}

function readGroupTradeFlag(existingDocs: { data: () => Record<string, unknown> }[]) {
  let flag: ReturnType<typeof normalizeTradeFlag> = null;
  for (const existingDoc of existingDocs) {
    const next = normalizeTradeFlag(existingDoc.data()?.tradeFlag as string);
    if (next === "iso") return "iso";
    if (next) flag = next;
  }
  return flag;
}

function readGroupTradeQuantity(
  existingDocs: { id: string; data: () => Record<string, unknown> }[],
) {
  const docs = existingDocs.map((existingDoc) => ({
    id: existingDoc.id,
    ...existingDoc.data(),
  }));
  return pickExplicitTradeQuantityFromDocs(docs);
}

function applyExplicitTradeQuantityClamp(
  updatePayload: Record<string, unknown>,
  nextQuantity: number,
  existingDocs: { id: string; data: () => Record<string, unknown> }[],
) {
  const explicit = readGroupTradeQuantity(existingDocs);
  if (explicit === undefined) {
    return { clamped: false };
  }
  const clamped = clampTradeQuantityForWrite(nextQuantity, explicit) ?? 0;
  updatePayload.tradeQuantity = clamped;
  return { clamped: clamped < explicit };
}

function entryKeepsZeroQuantity(entry: CollectionEntry) {
  return Boolean(normalizeTradeFlag(entry?.tradeFlag));
}

async function deleteExtraDocs(existingDocs: { ref: unknown }[]) {
  for (let index = 1; index < existingDocs.length; index += 1) {
    await deleteDoc(existingDocs[index].ref as ReturnType<typeof doc>);
  }
}

async function deleteAllDocs(existingDocs: { ref: unknown }[]) {
  await Promise.all(
    existingDocs.map((docSnap) => deleteDoc(docSnap.ref as ReturnType<typeof doc>)),
  );
}

export async function addToCollection(
  user: User,
  {
    card,
    finish = null,
    quantity = 1,
  }: { card: CollectibleRecord; finish?: string | null; quantity?: number },
) {
  requireAuth(user);
  const { skuId } = resolveTargetSku(card, finish);
  if (isRetiredPinId(skuId) || isRetiredPinId(card?.id)) {
    throw new Error("This pin is no longer listed.");
  }
  const addQuantity = normalizeQuantity(quantity) || 1;
  const { collectionRef, existingDocs } = await loadExistingDocs(user.uid, skuId);

  if (existingDocs.length === 0) {
    if (addQuantity > MAX_COLLECTION_QUANTITY) {
      throw new Error(
        `Quantity cannot exceed ${MAX_COLLECTION_QUANTITY} for a single collection entry.`,
      );
    }
    const payload = {
      ownerUid: user.uid,
      skuId,
      quantity: addQuantity,
      updatedAt: serverTimestamp(),
    };
    await addDoc(collectionRef, payload);
    return payload;
  }

  const keeper = existingDocs[0];
  const nextQuantity = sumQuantities(existingDocs) + addQuantity;
  if (nextQuantity > MAX_COLLECTION_QUANTITY) {
    throw new Error(
      `Quantity cannot exceed ${MAX_COLLECTION_QUANTITY} for a single collection entry.`,
    );
  }
  const updatePayload: Record<string, unknown> = {
    quantity: nextQuantity,
    updatedAt: serverTimestamp(),
  };
  applyExplicitTradeQuantityClamp(updatePayload, nextQuantity, existingDocs);
  await updateDoc(keeper.ref, updatePayload);
  await deleteExtraDocs(existingDocs);
  return { ownerUid: user.uid, skuId, quantity: nextQuantity };
}

export async function decrementFromCollection(
  user: User,
  { card, finish = null }: { card: CollectibleRecord; finish?: string | null },
) {
  requireAuth(user);
  const { skuId } = resolveTargetSku(card, finish);
  const { existingDocs } = await loadExistingDocs(user.uid, skuId);
  if (existingDocs.length === 0) {
    return { ownerUid: user.uid, skuId, quantity: 0, deleted: false };
  }

  const summedQuantity = sumQuantities(existingDocs);
  const nextQuantity = Math.max(0, summedQuantity - 1);
  let tradeFlag = readGroupTradeFlag(existingDocs);
  const clearedUft = nextQuantity <= 0 && tradeFlag === "uft";
  if (clearedUft) tradeFlag = null;

  if (nextQuantity <= 0 && !tradeFlag) {
    await deleteAllDocs(existingDocs);
    return { ownerUid: user.uid, skuId, quantity: 0, tradeFlag: null, deleted: true, clearedUft };
  }

  const keeper = existingDocs[0];
  const updatePayload: Record<string, unknown> = {
    quantity: nextQuantity,
    updatedAt: serverTimestamp(),
  };
  if (tradeFlag) {
    updatePayload.tradeFlag = tradeFlag;
  } else if (readGroupTradeFlag(existingDocs)) {
    updatePayload.tradeFlag = deleteField();
  }
  const clampMeta = applyExplicitTradeQuantityClamp(updatePayload, nextQuantity, existingDocs);
  if (nextQuantity <= 0 && readGroupTradeQuantity(existingDocs) !== undefined) {
    updatePayload.tradeQuantity = 0;
  }
  await updateDoc(keeper.ref, updatePayload);
  await deleteExtraDocs(existingDocs);
  return {
    ownerUid: user.uid,
    skuId,
    quantity: nextQuantity,
    tradeFlag,
    tradeQuantityClamped: clampMeta.clamped,
    deleted: false,
    clearedUft,
  };
}

export async function setCollectionTradeFlag(
  user: User,
  {
    card,
    finish = null,
    tradeFlag = null,
  }: { card: CollectibleRecord; finish?: string | null; tradeFlag?: string | null },
) {
  requireAuth(user);
  const { skuId } = resolveTargetSku(card, finish);
  if (isRetiredPinId(skuId) || isRetiredPinId(card?.id)) {
    throw new Error("This pin is no longer listed.");
  }
  const nextFlag = normalizeTradeFlag(tradeFlag);
  const { collectionRef, existingDocs } = await loadExistingDocs(user.uid, skuId);
  const quantity = sumQuantities(existingDocs);

  if (nextFlag === "uft" && quantity < 1) {
    throw new Error("own at least 1 to mark up for trade.");
  }

  if (existingDocs.length === 0) {
    if (!nextFlag) {
      return { ownerUid: user.uid, skuId, quantity: 0, tradeFlag: null, deleted: false };
    }
    const payload = {
      ownerUid: user.uid,
      skuId,
      quantity: 0,
      tradeFlag: nextFlag,
      updatedAt: serverTimestamp(),
    };
    await addDoc(collectionRef, payload);
    return { ...payload, deleted: false };
  }

  if (!nextFlag && quantity <= 0) {
    await deleteAllDocs(existingDocs);
    return { ownerUid: user.uid, skuId, quantity: 0, tradeFlag: null, deleted: true };
  }

  const keeper = existingDocs[0];
  const priorFlag = readGroupTradeFlag(existingDocs);
  const explicit = readGroupTradeQuantity(existingDocs);
  const updatePayload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  updatePayload.tradeFlag = nextFlag ?? deleteField();
  if (nextFlag === "iso") {
    if (explicit !== undefined && explicit > 0) {
      updatePayload.tradeQuantity = 0;
    }
  } else if (priorFlag === "iso" && nextFlag !== "iso" && explicit === 0) {
    updatePayload.tradeQuantity = deleteField();
  }
  await updateDoc(keeper.ref, updatePayload);
  await deleteExtraDocs(existingDocs);
  return { ownerUid: user.uid, skuId, quantity, tradeFlag: nextFlag, deleted: false };
}

export function keepsZeroQuantityEntry(entry: CollectionEntry) {
  return entryKeepsZeroQuantity(entry);
}
