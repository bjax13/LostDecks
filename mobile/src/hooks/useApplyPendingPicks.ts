import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { BULK_IMPORT_APPLIED } from "../analytics/events";
import { captureEvent } from "../analytics/posthog";
import { applyBulkCollectionUpdate } from "../collection/bulkImport";
import { useAuth } from "../contexts/AuthContext";
import { clearPendingPicks, loadPendingPicks, mergePickRows } from "../lib/pendingPicks";
import { useUserCollection } from "./useUserCollection";

export const PENDING_PICKS_APPLY_MAX_ATTEMPTS = 3;
export const PENDING_PICKS_RETRY_BACKOFF_MS = [400, 1200];

const APPLY_FAILURE_MESSAGE =
  "We couldn't save your pin picks after a few tries. They're still saved on this device—open Stash to import them.";

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function useApplyPendingPicks() {
  const { user } = useAuth();
  const { entries, status, serverConfirmed } = useUserCollection(user?.uid ?? null);
  const collectionReady = status === "ready" && serverConfirmed;
  const appliedRef = useRef(false);
  const [applyFailure, setApplyFailure] = useState<string | null>(null);

  useEffect(() => {
    if (!user?.uid || !collectionReady || appliedRef.current) {
      return undefined;
    }

    let cancelled = false;

    (async () => {
      const pending = await loadPendingPicks();
      if (!pending || cancelled) {
        return;
      }

      appliedRef.current = true;
      setApplyFailure(null);
      const entriesSnapshot = entries;

      for (let attempt = 0; attempt < PENDING_PICKS_APPLY_MAX_ATTEMPTS; attempt += 1) {
        try {
          const rows = mergePickRows(pending.quantities, entriesSnapshot);
          if (rows.length > 0) {
            const result = await applyBulkCollectionUpdate({
              ownerUid: user.uid,
              rows,
              existingEntries: entriesSnapshot,
              allowPins: true,
            });
            captureEvent(BULK_IMPORT_APPLIED, {
              created: result.created ?? 0,
              updated: result.updated ?? 0,
              deleted: result.deleted ?? 0,
            });
          }
          await clearPendingPicks();
          if (!cancelled) {
            router.replace("/(tabs)/matches");
          }
          return;
        } catch (error) {
          console.error("Failed to apply pending pin picks", error);
          const isLastAttempt = attempt >= PENDING_PICKS_APPLY_MAX_ATTEMPTS - 1;
          if (isLastAttempt) {
            if (!cancelled) {
              setApplyFailure(APPLY_FAILURE_MESSAGE);
            }
            return;
          }
          const backoffMs =
            PENDING_PICKS_RETRY_BACKOFF_MS[attempt] ??
            PENDING_PICKS_RETRY_BACKOFF_MS[PENDING_PICKS_RETRY_BACKOFF_MS.length - 1];
          await sleep(backoffMs);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user?.uid, collectionReady, entries]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: reset apply latch when signed-in user changes
  useEffect(() => {
    appliedRef.current = false;
    setApplyFailure(null);
  }, [user?.uid]);

  return { applyFailure };
}
