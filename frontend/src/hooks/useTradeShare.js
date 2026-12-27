import { useCallback, useMemo, useRef, useState } from "react";
import {
  buildShareDocument,
  enablePublicShare,
  generateShareId,
  refreshPublicShare,
  revokePublicShare,
} from "../lib/tradeShares.js";

/** @typedef {'idle' | 'enabling' | 'refreshing' | 'revoking'} TradeShareOperation */

export function useTradeShare({
  userId,
  entries,
  matchKeep,
  displayName,
  discordHandle,
  region,
  publicShareId,
}) {
  const operationRef = useRef(/** @type {TradeShareOperation} */ ("idle"));
  const [operation, setOperation] = useState(/** @type {TradeShareOperation} */ ("idle"));
  const [error, setError] = useState(null);

  const beginOperation = useCallback((next) => {
    if (operationRef.current !== "idle") {
      return false;
    }
    operationRef.current = next;
    setOperation(next);
    return true;
  }, []);

  const finishOperation = useCallback(() => {
    operationRef.current = "idle";
    setOperation("idle");
  }, []);

  const payload = useMemo(
    () =>
      buildShareDocument({
        ownerUid: userId,
        displayName,
        entries,
        matchKeep,
        discordHandle,
        region,
      }),
    [userId, displayName, entries, matchKeep, discordHandle, region],
  );

  const enableShare = useCallback(
    async (options = {}) => {
      const forceMint = options?.forceMint === true;
      if (!userId || !beginOperation("enabling")) {
        return null;
      }
      setError(null);
      try {
        const useStored = Boolean(publicShareId) && !forceMint;
        const shareId = useStored ? publicShareId : generateShareId();
        if (useStored) {
          await refreshPublicShare({ userId, shareId, payload });
        } else {
          await enablePublicShare({ userId, shareId, payload });
        }
        return shareId;
      } catch (err) {
        console.error("Failed to enable public share", err);
        setError(err);
        throw err;
      } finally {
        finishOperation();
      }
    },
    [beginOperation, finishOperation, payload, publicShareId, userId],
  );

  const refreshShare = useCallback(async () => {
    if (!userId || !publicShareId || !beginOperation("refreshing")) {
      return null;
    }
    setError(null);
    try {
      await refreshPublicShare({ userId, shareId: publicShareId, payload });
      return publicShareId;
    } catch (err) {
      console.error("Failed to refresh public share", err);
      setError(err);
      throw err;
    } finally {
      finishOperation();
    }
  }, [beginOperation, finishOperation, payload, publicShareId, userId]);

  const revokeShare = useCallback(async () => {
    if (!userId || !publicShareId || !beginOperation("revoking")) {
      return;
    }
    setError(null);
    try {
      await revokePublicShare({ userId, shareId: publicShareId });
    } catch (err) {
      console.error("Failed to revoke public share", err);
      setError(err);
      throw err;
    } finally {
      finishOperation();
    }
  }, [beginOperation, finishOperation, publicShareId, userId]);

  const busy = operation !== "idle";

  return {
    busy,
    operation,
    error,
    enableShare,
    refreshShare,
    revokeShare,
  };
}
