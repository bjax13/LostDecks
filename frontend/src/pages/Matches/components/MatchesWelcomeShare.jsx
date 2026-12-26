import { useEffect, useMemo, useRef, useState } from "react";
import { TRADE_LIST_SHARED } from "../../../analytics/events.js";
import { captureEvent } from "../../../analytics/posthog.js";
import { useAuth } from "../../../contexts/AuthContext";
import { CopyToClipboardError } from "../../../lib/copyToClipboard.js";
import { shareTradeListLink } from "../../../lib/shareTradeListLink.js";
import {
  buildShareDocument,
  enablePublicShare,
  fetchShareSnapshot,
  generateShareId,
  refreshPublicShare,
  revokePublicShare,
} from "../../../lib/tradeShares.js";
import {
  DEFAULT_MATCH_KEEP_BY_LANE,
  subscribeUserPreferences,
} from "../../../lib/userPreferences.js";
import { useUserCollection } from "../../Collection/hooks/useUserCollection.js";
import { buildShareUrl } from "../../Collection/utils/isoUftPost.js";

export default function MatchesWelcomeShare() {
  const { user } = useAuth();
  const ownerUid = user?.uid ?? null;
  const { entries, status: collectionStatus, serverConfirmed } = useUserCollection(ownerUid);
  const [prefsShareId, setPrefsShareId] = useState("");
  const [prefsReady, setPrefsReady] = useState(false);
  const [matchKeep, setMatchKeep] = useState(() => ({ ...DEFAULT_MATCH_KEEP_BY_LANE }));
  const [discordHandle, setDiscordHandle] = useState("");
  const [matchRegion, setMatchRegion] = useState("");
  const [shareUrl, setShareUrl] = useState(null);
  const [prepError, setPrepError] = useState(null);
  const [prepInProgress, setPrepInProgress] = useState(false);
  const [shareMessage, setShareMessage] = useState(null);
  const [shareError, setShareError] = useState(null);
  const [manualCopyUrl, setManualCopyUrl] = useState(null);
  const [sharing, setSharing] = useState(false);
  const prepRequestRef = useRef(0);
  /** Share id minted this visit before userPreferences.publicShareId catches up. */
  const mintedShareIdRef = useRef(/** @type {string | null} */ (null));
  /** Serializes Firestore prep so concurrent effect runs cannot mint multiple share docs. */
  const prepChainRef = useRef(Promise.resolve());

  useEffect(() => {
    mintedShareIdRef.current = null;
    prepChainRef.current = Promise.resolve();
    if (!ownerUid) {
      setPrefsShareId("");
      setPrefsReady(false);
      setMatchKeep({ ...DEFAULT_MATCH_KEEP_BY_LANE });
      setDiscordHandle("");
      setMatchRegion("");
      setShareUrl(null);
      return undefined;
    }
    setPrefsReady(false);
    return subscribeUserPreferences(ownerUid, (prefs) => {
      setPrefsShareId(prefs.publicShareId || "");
      setMatchKeep(prefs.matchKeep);
      setDiscordHandle(prefs.discordHandle || "");
      setMatchRegion(prefs.matchRegion || "");
      setPrefsReady(true);
    });
  }, [ownerUid]);

  const shareDisplayName = useMemo(() => {
    const fromProfile = typeof user?.displayName === "string" ? user.displayName.trim() : "";
    if (fromProfile) {
      return fromProfile;
    }
    const emailLocal = typeof user?.email === "string" ? user.email.split("@")[0]?.trim() : "";
    return emailLocal || "Collector";
  }, [user?.displayName, user?.email]);

  const sharePayload = useMemo(
    () =>
      buildShareDocument({
        ownerUid,
        displayName: shareDisplayName,
        entries: entries ?? [],
        matchKeep,
        discordHandle,
        region: matchRegion,
      }),
    [ownerUid, shareDisplayName, entries, matchKeep, discordHandle, matchRegion],
  );

  const collectionLoading = collectionStatus === "loading";
  const collectionErrored = collectionStatus === "error";
  const shareReady = Boolean(shareUrl) && !prepInProgress;
  const controlsDisabled =
    !ownerUid || !prefsReady || collectionLoading || collectionErrored || !shareReady || sharing;

  useEffect(() => {
    if (!ownerUid || !prefsReady || collectionLoading || collectionErrored) {
      setShareUrl(null);
      return undefined;
    }

    const knownShareId = prefsShareId || mintedShareIdRef.current;
    if (!knownShareId && !serverConfirmed) {
      setShareUrl(null);
      return undefined;
    }

    const requestId = prepRequestRef.current + 1;
    prepRequestRef.current = requestId;
    let cancelled = false;

    const prepareShare = async () => {
      setPrepInProgress(true);
      setPrepError(null);
      setShareUrl(null);
      setManualCopyUrl(null);

      try {
        let shareId = prefsShareId || mintedShareIdRef.current;

        if (shareId) {
          const snapshot = await fetchShareSnapshot(shareId);
          if (!snapshot) {
            const tombstonedId = shareId;
            try {
              await revokePublicShare({ userId: ownerUid, shareId: tombstonedId });
            } catch (revokeErr) {
              console.error("Failed to clear tombstoned trade list share", revokeErr);
            }
            if (mintedShareIdRef.current === tombstonedId) {
              mintedShareIdRef.current = null;
            }
            shareId = "";
          }
        }

        if (shareId) {
          await refreshPublicShare({ userId: ownerUid, shareId, payload: sharePayload });
        } else {
          if (!mintedShareIdRef.current) {
            mintedShareIdRef.current = generateShareId();
          }
          shareId = mintedShareIdRef.current;
          await enablePublicShare({ userId: ownerUid, shareId, payload: sharePayload });
        }

        if (!shareId || cancelled || prepRequestRef.current !== requestId) {
          return;
        }

        setShareUrl(buildShareUrl({ shareId, campaign: "trade_list", medium: "trade_list" }));
      } catch (err) {
        console.error("Failed to prepare trade list share", err);
        if (!cancelled && prepRequestRef.current === requestId) {
          setPrepError("Could not prepare your trade list link. Try again from Collection.");
        }
      } finally {
        if (!cancelled && prepRequestRef.current === requestId) {
          setPrepInProgress(false);
        }
      }
    };

    prepChainRef.current = prepChainRef.current.then(() => {
      if (cancelled) {
        return undefined;
      }
      return prepareShare();
    });

    return () => {
      cancelled = true;
    };
  }, [
    collectionErrored,
    collectionLoading,
    ownerUid,
    prefsReady,
    prefsShareId,
    serverConfirmed,
    sharePayload,
  ]);

  function handleShare() {
    if (!shareUrl || controlsDisabled) {
      return;
    }
    setShareMessage(null);
    setShareError(null);
    setManualCopyUrl(null);
    setSharing(true);

    void shareTradeListLink(shareUrl)
      .then((method) => {
        captureEvent(TRADE_LIST_SHARED, { method, source: "matches_welcome" });
        setShareMessage(
          method === "native" ? "Shared your trade list link." : "Link copied to clipboard.",
        );
      })
      .catch((err) => {
        if (err?.name === "AbortError") {
          return;
        }
        if (err instanceof CopyToClipboardError) {
          setManualCopyUrl(shareUrl);
          return;
        }
        console.error("Failed to share trade list", err);
        setShareError("Could not share your link. Try again.");
      })
      .finally(() => {
        setSharing(false);
      });
  }

  let buttonLabel = "Share your list";
  if (prepInProgress) {
    buttonLabel = "Preparing link…";
  } else if (!prefsReady || collectionLoading) {
    buttonLabel = "Loading…";
  }

  return (
    <div className="matches-welcome-share-block">
      <button
        type="button"
        className="matches-contact-button matches-welcome-share-button"
        onClick={handleShare}
        disabled={controlsDisabled}
        aria-busy={sharing || prepInProgress}
      >
        {buttonLabel}
      </button>
      {shareMessage ? (
        <p className="matches-welcome-share-status" role="status">
          {shareMessage}
        </p>
      ) : null}
      {manualCopyUrl ? (
        <p className="matches-welcome-share-manual" role="status">
          Copy this link manually:{" "}
          <a href={manualCopyUrl} className="matches-welcome-share-manual-link">
            {manualCopyUrl}
          </a>
        </p>
      ) : null}
      {shareError ? (
        <p className="matches-welcome-share-error" role="alert">
          {shareError}
        </p>
      ) : null}
      {prepError ? (
        <p className="matches-welcome-share-error" role="alert">
          {prepError}
        </p>
      ) : null}
      {collectionErrored ? (
        <p className="matches-welcome-share-error" role="alert">
          Could not load your collection. Try again before sharing.
        </p>
      ) : null}
    </div>
  );
}
