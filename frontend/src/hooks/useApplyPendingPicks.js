import { createElement, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { GETTING_STARTED_SAVED } from "../analytics/events.js";
import { captureEvent } from "../analytics/posthog.js";
import { captureQrPicksSaved } from "../analytics/qrPicksAnalytics.js";
import { useAuth } from "../contexts/AuthContext";
import {
  clearPendingPicks,
  loadPendingPicks,
  mergePickRows,
  navigateAfterPendingPicksApply,
} from "../lib/pendingPicks.js";
import { useUserCollection } from "../pages/Collection/hooks/useUserCollection";
import { applyBulkCollectionUpdate } from "../pages/Collection/utils/bulkImport";
import {
  COLLECTIBLE_TYPE_PINS,
  collectibleTypeFromPickQuantities,
} from "../pages/GettingStarted/gettingStartedCatalog";

/** @internal Visible to tests */
export const PENDING_PICKS_APPLY_MAX_ATTEMPTS = 3;
/** @internal Visible to tests */
export const PENDING_PICKS_RETRY_BACKOFF_MS = [400, 1200];

const APPLY_FAILURE_MESSAGE =
  "We couldn't save your pending picks after a few tries. They're still saved on this device—open Collection to import them.";

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * After sign-in/sign-up, apply any QR pending pin picks exactly once and land on Matches.
 * @returns {{ applyFailure: string | null }}
 */
export function useApplyPendingPicks() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { entries, status, serverConfirmed } = useUserCollection(user?.uid ?? null);
  const collectionReady = status === "ready" && serverConfirmed;
  const appliedRef = useRef(false);
  const [applyFailure, setApplyFailure] = useState(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: entries captured when collectionReady; ignore live listener updates mid-apply
  useEffect(() => {
    if (!user?.uid || !collectionReady || appliedRef.current) {
      return undefined;
    }

    const pending = loadPendingPicks();
    if (!pending) {
      return undefined;
    }

    appliedRef.current = true;
    setApplyFailure(null);
    const entriesSnapshot = entries;

    (async () => {
      for (let attempt = 0; attempt < PENDING_PICKS_APPLY_MAX_ATTEMPTS; attempt += 1) {
        try {
          const rows = mergePickRows(pending.quantities, entriesSnapshot);
          const bulkResult =
            rows.length > 0
              ? await applyBulkCollectionUpdate({
                  ownerUid: user.uid,
                  rows,
                  existingEntries: entriesSnapshot,
                  allowPins: true,
                })
              : null;
          const pendingFlow = pending.source?.flow ?? "quick_pins";
          if (pendingFlow === "quick_pins") {
            captureQrPicksSaved({
              user,
              quantities: pending.quantities,
              rowsWritten: rows.length,
              source: pending.source,
            });
            captureEvent(GETTING_STARTED_SAVED, {
              collectibleType: COLLECTIBLE_TYPE_PINS,
              flow: "quick_pins",
              created: bulkResult?.created ?? 0,
              updated: bulkResult?.updated ?? 0,
              deleted: bulkResult?.deleted ?? 0,
            });
          } else if (pendingFlow === "manual_review") {
            captureEvent(GETTING_STARTED_SAVED, {
              collectibleType: collectibleTypeFromPickQuantities(pending.quantities),
              flow: "manual_review",
              created: bulkResult?.created ?? 0,
              updated: bulkResult?.updated ?? 0,
              deleted: bulkResult?.deleted ?? 0,
            });
          }
          clearPendingPicks();
          navigateAfterPendingPicksApply(pending, navigate);
          return;
        } catch (error) {
          console.error("Failed to apply pending pin picks", error);
          const isLastAttempt = attempt >= PENDING_PICKS_APPLY_MAX_ATTEMPTS - 1;
          if (isLastAttempt) {
            setApplyFailure(APPLY_FAILURE_MESSAGE);
            return;
          }
          const backoffMs =
            PENDING_PICKS_RETRY_BACKOFF_MS[attempt] ??
            PENDING_PICKS_RETRY_BACKOFF_MS[PENDING_PICKS_RETRY_BACKOFF_MS.length - 1];
          await sleep(backoffMs);
        }
      }
    })();

    return undefined;
  }, [user?.uid, collectionReady, navigate]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: reset apply latch when signed-in user changes
  useEffect(() => {
    appliedRef.current = false;
    setApplyFailure(null);
  }, [user?.uid]);

  return { applyFailure };
}

export function PendingPicksApplier() {
  const { applyFailure } = useApplyPendingPicks();
  if (!applyFailure) {
    return null;
  }
  return createElement(
    "p",
    { className: "pending-picks-applier__alert", role: "alert" },
    applyFailure,
  );
}
