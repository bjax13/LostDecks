import { arrayRemove, arrayUnion, doc, getDoc, setDoc, updateDoc } from "firebase/firestore";
import { db } from "../../../lib/firebase";

export const ADMIN_REPORTS_CONFIG_PATH = ["config", "adminReports"];

/**
 * @returns {Promise<string[]>}
 */
export async function loadIsoReportExcludedUids() {
  if (!db) {
    return [];
  }
  const snapshot = await getDoc(doc(db, ...ADMIN_REPORTS_CONFIG_PATH));
  if (!snapshot.exists()) {
    return [];
  }
  const value = snapshot.data()?.isoReportExcludedUids;
  return Array.isArray(value)
    ? value.filter((uid) => typeof uid === "string" && uid.trim().length > 0)
    : [];
}

/**
 * @param {string} uid
 */
export async function excludeUidFromIsoReport(uid) {
  if (!db || typeof uid !== "string" || !uid.trim()) {
    throw new Error("A valid collector uid is required.");
  }
  const ref = doc(db, ...ADMIN_REPORTS_CONFIG_PATH);
  const snapshot = await getDoc(ref);
  if (!snapshot.exists()) {
    await setDoc(ref, { isoReportExcludedUids: [uid.trim()] });
    return;
  }
  await updateDoc(ref, { isoReportExcludedUids: arrayUnion(uid.trim()) });
}

/**
 * @param {string} uid
 */
export async function unexcludeUidFromIsoReport(uid) {
  if (!db || typeof uid !== "string" || !uid.trim()) {
    throw new Error("A valid collector uid is required.");
  }
  const ref = doc(db, ...ADMIN_REPORTS_CONFIG_PATH);
  await updateDoc(ref, { isoReportExcludedUids: arrayRemove(uid.trim()) });
}
