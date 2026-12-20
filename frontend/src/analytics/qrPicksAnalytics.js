import { QR_PICKS_SAVED } from "./events.js";
import { captureEvent, consumeRecentSignup, syncPostHogUser } from "./posthog.js";

/**
 * @param {Record<string, number> | null | undefined} quantities
 */
export function countActivePicks(quantities) {
  if (!quantities || typeof quantities !== "object") {
    return 0;
  }
  let count = 0;
  for (const value of Object.values(quantities)) {
    if (typeof value === "number" && Number.isFinite(value) && value > 0) {
      count += 1;
    }
  }
  return count;
}

/**
 * @param {{
 *   user?: { uid?: string } | null,
 *   quantities: Record<string, number>,
 *   rowsWritten: number,
 *   source?: { utm_source?: string | null, utm_campaign?: string | null },
 *   isNewUser?: boolean,
 * }} options
 */
export function captureQrPicksSaved({ user, quantities, rowsWritten, source = {}, isNewUser }) {
  if (user?.uid) {
    syncPostHogUser(user);
  }
  const resolvedIsNewUser =
    typeof isNewUser === "boolean"
      ? isNewUser
      : user?.uid
        ? consumeRecentSignup({ uid: user.uid })
        : false;
  captureEvent(QR_PICKS_SAVED, {
    pick_count: countActivePicks(quantities),
    rows_written: rowsWritten,
    utm_source: typeof source.utm_source === "string" ? source.utm_source : null,
    utm_campaign: typeof source.utm_campaign === "string" ? source.utm_campaign : null,
    is_new_user: resolvedIsNewUser,
  });
}
