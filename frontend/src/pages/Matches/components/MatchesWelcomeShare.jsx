import { useEffect, useMemo, useState } from "react";
import { TRADE_LIST_SHARED } from "../../../analytics/events.js";
import { captureEvent } from "../../../analytics/posthog.js";
import { useAuth } from "../../../contexts/AuthContext";
import { useTradeShare } from "../../../hooks/useTradeShare.js";
import { shareTradeListLink } from "../../../lib/shareTradeListLink.js";
import {
  DEFAULT_MATCH_KEEP_BY_LANE,
  subscribeUserPreferences,
} from "../../../lib/userPreferences.js";
import { useUserCollection } from "../../Collection/hooks/useUserCollection.js";
import { buildShareUrl } from "../../Collection/utils/isoUftPost.js";

export default function MatchesWelcomeShare() {
  const { user } = useAuth();
  const ownerUid = user?.uid ?? null;
  const { entries, status: collectionStatus } = useUserCollection(ownerUid);
  const [publicShareId, setPublicShareId] = useState("");
  const [matchKeep, setMatchKeep] = useState(() => ({ ...DEFAULT_MATCH_KEEP_BY_LANE }));
  const [discordHandle, setDiscordHandle] = useState("");
  const [matchRegion, setMatchRegion] = useState("");
  const [shareMessage, setShareMessage] = useState(null);
  const [shareError, setShareError] = useState(null);
  const [sharing, setSharing] = useState(false);

  useEffect(() => {
    if (!ownerUid) {
      setPublicShareId("");
      setMatchKeep({ ...DEFAULT_MATCH_KEEP_BY_LANE });
      setDiscordHandle("");
      setMatchRegion("");
      return undefined;
    }
    return subscribeUserPreferences(ownerUid, (prefs) => {
      setPublicShareId(prefs.publicShareId || "");
      setMatchKeep(prefs.matchKeep);
      setDiscordHandle(prefs.discordHandle || "");
      setMatchRegion(prefs.matchRegion || "");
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
    enableShare,
    refreshShare,
    error: tradeShareError,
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
    !ownerUid || collectionLoading || collectionErrored || sharing || shareBusy;

  async function handleShare() {
    if (controlsDisabled) {
      return;
    }
    setShareMessage(null);
    setShareError(null);
    setSharing(true);
    try {
      let shareId = publicShareId;
      if (shareId) {
        await refreshShare();
      } else {
        shareId = await enableShare();
      }
      if (!shareId) {
        setShareError("Could not turn on your public trade list. Try again from Collection.");
        return;
      }

      const url = buildShareUrl({ shareId, campaign: "trade_list", medium: "trade_list" });
      const method = await shareTradeListLink(url);
      captureEvent(TRADE_LIST_SHARED, { method, source: "matches_welcome" });
      setShareMessage(
        method === "native" ? "Shared your trade list link." : "Link copied to clipboard.",
      );
    } catch (err) {
      if (err?.name === "AbortError") {
        return;
      }
      console.error("Failed to share trade list", err);
      setShareError("Could not share your link. Try again.");
    } finally {
      setSharing(false);
    }
  }

  const showPrefsError = tradeShareError && !shareError;

  return (
    <div className="matches-welcome-share-block">
      <button
        type="button"
        className="matches-contact-button matches-welcome-share-button"
        onClick={handleShare}
        disabled={controlsDisabled}
        aria-busy={sharing || shareBusy}
      >
        {sharing || shareBusy ? "Preparing link…" : "Share your list"}
      </button>
      {shareMessage ? (
        <p className="matches-welcome-share-status" role="status">
          {shareMessage}
        </p>
      ) : null}
      {shareError ? (
        <p className="matches-welcome-share-error" role="alert">
          {shareError}
        </p>
      ) : null}
      {collectionErrored ? (
        <p className="matches-welcome-share-error" role="alert">
          Could not load your collection. Try again before sharing.
        </p>
      ) : null}
      {showPrefsError ? (
        <p className="matches-welcome-share-error" role="alert">
          Could not update your public trade list. Try again.
        </p>
      ) : null}
    </div>
  );
}
