import { useEffect, useRef } from "react";
import { normalizeTradeFlag } from "../../../lib/tradeFlag.js";
import { useCollectionQuantityMutations } from "./useCollectionQuantityMutations";

function isZeroQuantityEntry(entry) {
  const quantity =
    typeof entry?.quantity === "number" && Number.isFinite(entry.quantity)
      ? Math.max(0, Math.floor(entry.quantity))
      : 0;
  return quantity <= 0 && !normalizeTradeFlag(entry?.tradeFlag);
}

/**
 * Hard-delete soft-zero (quantity 0) collection docs once when a page mounts/reloads.
 * In-session decrements to 0 keep the docs so the UI can linger until navigation/refresh.
 *
 * @param {boolean | "idle" | "loading" | "ready" | "error"} loadGate Pass `true` or `"loading"` while
 *   collection data is not reliable; pass `false` on list pages when `!loading`, or `"ready"` on detail.
 */
export function usePurgeSoftZeroEntriesOnMount(ownerUid, entries, loadGate) {
  const { purgeZeroQuantityEntries } = useCollectionQuantityMutations();
  const hasPurgedZerosRef = useRef(false);
  const collectionReady = loadGate === "ready" || loadGate === false;
  const collectionBlocked =
    loadGate === true || loadGate === "loading" || loadGate === "error" || loadGate === "idle";

  useEffect(() => {
    if (!ownerUid || collectionBlocked || !collectionReady || hasPurgedZerosRef.current) {
      return undefined;
    }
    hasPurgedZerosRef.current = true;

    const zeroEntries = (Array.isArray(entries) ? entries : []).filter(isZeroQuantityEntry);
    if (zeroEntries.length === 0) {
      return undefined;
    }

    let cancelled = false;
    (async () => {
      try {
        await purgeZeroQuantityEntries(zeroEntries);
      } catch (err) {
        if (!cancelled) {
          console.error("Failed to purge zero-quantity collection entries", err);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [collectionBlocked, collectionReady, entries, ownerUid, purgeZeroQuantityEntries]);
}
