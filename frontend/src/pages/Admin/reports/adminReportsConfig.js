import { deleteField, doc, getDoc, setDoc, updateDoc } from "firebase/firestore";
import { db } from "../../../lib/firebase";

/** @type {[string, string]} */
export const ADMIN_REPORTS_CONFIG_PATH = ["config", "adminReports"];

/** Default row count for ranked site reports (most owned, most ISO, etc.). */
export const ADMIN_REPORT_TOP_N = 25;

/**
 * @param {unknown} value
 * @returns {string[]}
 */
export function parseIsoReportExcludedUids(value) {
  if (Array.isArray(value)) {
    return value.filter((uid) => typeof uid === "string" && uid.trim().length > 0);
  }
  if (value && typeof value === "object") {
    return Object.keys(value).filter((uid) => typeof uid === "string" && uid.trim().length > 0);
  }
  return [];
}

/**
 * @param {string} uid
 */
export async function excludeUidFromIsoReport(uid) {
  if (!db || typeof uid !== "string" || !uid.trim()) {
    throw new Error("A valid collector uid is required.");
  }
  const trimmed = uid.trim();
  const ref = doc(db, ...ADMIN_REPORTS_CONFIG_PATH);
  await setDoc(ref, { isoReportExcludedUids: { [trimmed]: true } }, { merge: true });
}

/**
 * One-shot read of ISO report account exclusions (shared by other admin reports).
 * @returns {Promise<string[]>}
 */
export async function fetchIsoReportExcludedUids() {
  if (!db) {
    return [];
  }
  const ref = doc(db, ...ADMIN_REPORTS_CONFIG_PATH);
  const snapshot = await getDoc(ref);
  return parseIsoReportExcludedUids(snapshot.data()?.isoReportExcludedUids);
}

export async function unexcludeUidFromIsoReport(uid) {
  if (!db || typeof uid !== "string" || !uid.trim()) {
    throw new Error("A valid collector uid is required.");
  }
  const ref = doc(db, ...ADMIN_REPORTS_CONFIG_PATH);
  await updateDoc(ref, { [`isoReportExcludedUids.${uid.trim()}`]: deleteField() });
}
