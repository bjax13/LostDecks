import { useEffect, useMemo, useState } from "react";
import { TRADE_LIST_SHARED } from "../../../analytics/events.js";
import { captureEvent } from "../../../analytics/posthog.js";
import { useAuth } from "../../../contexts/AuthContext";
import { useTradeShare } from "../../../hooks/useTradeShare.js";
import { CopyToClipboardError } from "../../../lib/copyToClipboard.js";
import { shareTradeListLink } from "../../../lib/shareTradeListLink.js";
import { fetchShareSnapshot, revokePublicShare } from "../../../lib/tradeShares.js";
import {
  DEFAULT_MATCH_KEEP_BY_LANE,
  subscribeUserPreferences,
} from "../../../lib/userPreferences.js";
import { useUserCollection } from "../../Collection/hooks/useUserCollection.js";
import { buildShareUrl } from "../../Collection/utils/isoUftPost.js";

/**
 * Share control for the empty Matches panel — prepares or refreshes the public list only on click.
 */
export default function MatchesEmptyShare() {
  const { user } = useAuth();
  const ownerUid = user?.uid ?? null;
  const { entries, status: collectionStatus } = useUserCollection(ownerUid);
  const [prefsReady, setPrefsReady] = useState(false);
  const [matchKeep, setMatchKeep] = useState(() => ({ ...DEFAULT_MATCH_KEEP_BY_LANE }));
  const [publicShareId, setPublicShareId] = useState("");
  const [discordHandle, setDiscordHandle] = useState("");
  const [matchRegion, setMatchRegion] = useState("");
  const [shareMessage, setShareMessage] = useState(null);
  const [shareError, setShareError] = useState(null);
  const [manualCopyUrl, setManualCopyUrl] = useState(null);
  const [sharing, setSharing] = useState(false);

  useEffect(() => {
    if (!ownerUid) {
      setPrefsReady(false);
      setPublicShareId("");
      setMatchKeep({ ...DEFAULT_MATCH_KEEP_BY_LANE });
      setDiscordHandle("");
      setMatchRegion("");
      return undefined;
    }
    setPrefsReady(false);
    return subscribeUserPreferences(ownerUid, (prefs) => {
      setPublicShareId(prefs.publicShareId || "");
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

  const {
    busy: shareBusy,
    error: prepError,
    enableShare,
    refreshShare,
  } = useTradeShare({
    userId: ownerUid,
    entries: entries ?? [],
    matchKeep,
    displayName: shareDisplayName,
    discordHandle,
    region: matchRegion,
    publicShareId,
  });

  const collectionLoading = collectionStatus === "loading";
  const collectionErrored = collectionStatus === "error";
  const controlsDisabled =
    !ownerUid || !prefsReady || collectionLoading || collectionErrored || sharing || shareBusy;

  async function handleShare() {
    if (controlsDisabled) {
      return;
    }
    setShareMessage(null);
    setShareError(null);
    setManualCopyUrl(null);
    setSharing(true);

    try {
      let shareId = publicShareId;
      if (shareId) {
        const snapshot = await fetchShareSnapshot(shareId);
        if (!snapshot) {
          const tombstonedId = shareId;
          try {
            await revokePublicShare({ userId: ownerUid, shareId: tombstonedId });
          } catch (revokeErr) {
            console.error("Failed to clear tombstoned trade list share", revokeErr);
          }
          setPublicShareId("");
          shareId = await enableShare({ forceMint: true });
        } else {
          shareId = (await refreshShare()) ?? shareId;
        }
      } else {
        shareId = await enableShare();
      }
      if (!shareId) {
        setShareError("Could not prepare your trade list link. Try again from Collection.");
        return;
      }
      const shareUrl = buildShareUrl({
        shareId,
        campaign: "trade_list",
        medium: "trade_list",
      });
      const method = await shareTradeListLink(shareUrl);
      captureEvent(TRADE_LIST_SHARED, { method, source: "matches_empty" });
      setShareMessage(
        method === "native" ? "Shared your trade list link." : "Link copied to clipboard.",
      );
    } catch (err) {
      if (err?.name === "AbortError") {
        return;
      }
      if (err instanceof CopyToClipboardError) {
        setManualCopyUrl(err.text ?? null);
        return;
      }
      console.error("Failed to share trade list from empty matches", err);
      setShareError("Could not share your link. Try again.");
    } finally {
      setSharing(false);
    }
  }

  let buttonLabel = "Share your list";
  if (sharing || shareBusy) {
    buttonLabel = "Preparing link…";
  } else if (!prefsReady || collectionLoading) {
    buttonLabel = "Loading…";
  }

  return (
    <div className="matches-empty-share">
      <button
        type="button"
        className="matches-contact-button matches-welcome-share-button"
        onClick={() => void handleShare()}
        disabled={controlsDisabled}
        aria-busy={sharing || shareBusy}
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
          Could not prepare your trade list link. Try again from Collection.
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
