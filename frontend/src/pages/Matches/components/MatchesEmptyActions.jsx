import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { TRADE_FLAG_SET } from "../../../analytics/events.js";
import { captureEvent } from "../../../analytics/posthog.js";
import PinImage from "../../../components/PinImage/PinImage.jsx";
import TradeQuantityIsoPrompt from "../../../components/TradeQuantityIsoPrompt.jsx";
import { useAuth } from "../../../contexts/AuthContext";
import { getSkuRecord } from "../../../data/collectibles";
import { pickExplicitTradeQuantityFromDocs } from "../../../lib/tradeableCount.js";
import { buildTradeFlagBySkuId, TRADE_FLAG_ISO, TRADE_FLAG_UFT } from "../../../lib/tradeFlag.js";
import {
  DEFAULT_MATCH_KEEP_BY_LANE,
  subscribeUserPreferences,
} from "../../../lib/userPreferences.js";
import { useCollectionQuantityMutations } from "../../Collectibles/hooks/useCollectionQuantityMutations.js";
import { useUserCollection } from "../../Collection/hooks/useUserCollection.js";
import { buildMatchesEmptyActionCandidates } from "../../Collection/utils/isoUftPost.js";
import MatchesEmptyShare from "./MatchesEmptyShare.jsx";

function formatSkuLabel(skuId) {
  const sku = getSkuRecord(skuId);
  if (!sku) {
    return skuId.trim();
  }
  const displayName = sku.card?.displayName?.trim();
  const cardId = sku.cardId?.trim();
  const fallbackSkuId = sku.skuId?.trim() || skuId.trim();
  const cardName = displayName || cardId || fallbackSkuId;
  const finish = sku.finish?.trim();
  const finishLabel = finish ? ` (${finish})` : "";
  return `${cardName}${finishLabel}`;
}

function pinSlotForSku(skuId) {
  const sku = getSkuRecord(skuId);
  const card = sku?.card;
  const id = card?.id || skuId;
  const isPin =
    card?.collectibleType === "pin" ||
    card?.category === "pin" ||
    /^PIN-[A-Z0-9]{2,6}-\d{2,3}$/.test(typeof id === "string" ? id : "");
  if (!isPin) return null;
  return {
    pinId: id,
    name: card?.displayName || id,
    image: card?.image,
  };
}

function FlagToggleButton({ flag, active, disabled, busy, onClick, children }) {
  return (
    <button
      type="button"
      className={`matches-empty-flag ${active ? "matches-empty-flag--active" : ""}`}
      data-flag={flag}
      disabled={disabled || busy}
      aria-pressed={active}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

/** @type {import('react').FC<{ skuId: string; meta: string; owned?: number; tradeFlagBySku: Record<string, string | undefined>; busySku: string | null; onToggle: (skuId: string, flag: string) => void | Promise<void> }>} */
const ActionRow = function ActionRow({
  skuId,
  meta,
  owned = 0,
  tradeFlagBySku,
  busySku,
  onToggle,
}) {
  const pin = pinSlotForSku(skuId);
  const current = tradeFlagBySku[skuId] ?? null;
  const rowBusy = busySku === skuId;
  const uftDisabled = owned < 1;

  return (
    <li className="matches-empty-item">
      <span className="matches-empty-item-main">
        {pin ? (
          <PinImage pinId={pin.pinId} name={pin.name} image={pin.image} variant="match" />
        ) : null}
        <span className="matches-empty-item-name">{formatSkuLabel(skuId)}</span>
      </span>
      <span className="matches-empty-item-meta">
        {meta ? <span className="matches-empty-item-qty">{meta}</span> : null}
        <span className="matches-empty-item-flags">
          <FlagToggleButton
            flag="iso"
            active={current === TRADE_FLAG_ISO}
            busy={rowBusy}
            disabled={false}
            onClick={() => onToggle(skuId, TRADE_FLAG_ISO)}
          >
            ISO
          </FlagToggleButton>
          <FlagToggleButton
            flag="uft"
            active={current === TRADE_FLAG_UFT}
            busy={rowBusy}
            disabled={uftDisabled}
            onClick={() => onToggle(skuId, TRADE_FLAG_UFT)}
          >
            UFT
          </FlagToggleButton>
        </span>
      </span>
    </li>
  );
};

export default function MatchesEmptyActions() {
  const { user } = useAuth();
  const ownerUid = user?.uid ?? null;
  const { entries, status: collectionStatus } = useUserCollection(ownerUid);
  const { setCollectionTradeFlag, status: mutationStatus } = useCollectionQuantityMutations();
  const [matchKeep, setMatchKeep] = useState(() => ({ ...DEFAULT_MATCH_KEEP_BY_LANE }));
  const [prefsReady, setPrefsReady] = useState(false);
  const [busySku, setBusySku] = useState(null);
  const [isoTradePrompt, setIsoTradePrompt] = useState(null);

  useEffect(() => {
    if (!ownerUid) {
      setPrefsReady(false);
      setMatchKeep({ ...DEFAULT_MATCH_KEEP_BY_LANE });
      return undefined;
    }
    return subscribeUserPreferences(ownerUid, (prefs) => {
      setMatchKeep(prefs.matchKeep ?? { ...DEFAULT_MATCH_KEEP_BY_LANE });
      setPrefsReady(true);
    });
  }, [ownerUid]);

  const tradeFlagBySku = useMemo(() => buildTradeFlagBySkuId(entries ?? []), [entries]);

  const { uftCandidates, isoCandidates } = useMemo(() => {
    if (!prefsReady || collectionStatus !== "ready") {
      return { uftCandidates: [], isoCandidates: [] };
    }
    return buildMatchesEmptyActionCandidates(entries ?? [], { matchKeep });
  }, [collectionStatus, entries, matchKeep, prefsReady]);

  async function applyTradeFlag(skuId, flag, next) {
    const sku = getSkuRecord(skuId);
    const card = sku?.card;
    if (!card) {
      return;
    }
    const finish = sku.finish ? sku.finish.toUpperCase() : null;
    setBusySku(skuId);
    try {
      await setCollectionTradeFlag({
        card,
        finish: finish || null,
        tradeFlag: next,
      });
      if (next) {
        captureEvent(TRADE_FLAG_SET, { flag: next, skuId });
      }
    } catch (err) {
      console.error("Failed to toggle trade flag from matches empty state", err);
    } finally {
      setBusySku(null);
    }
  }

  function handleToggle(skuId, flag) {
    const current = tradeFlagBySku[skuId] ?? null;
    const next = current === flag ? null : flag;
    if (next === TRADE_FLAG_ISO) {
      const skuEntries = (entries ?? []).filter((entry) => entry?.skuId === skuId);
      const explicit = pickExplicitTradeQuantityFromDocs(skuEntries);
      if (explicit !== undefined && explicit > 0) {
        setIsoTradePrompt({ skuId, tradeQuantity: explicit, flag });
        return;
      }
    }
    void applyTradeFlag(skuId, flag, next);
  }

  const loading = collectionStatus === "loading" || !prefsReady;
  const errored = collectionStatus === "error";
  const mutating = mutationStatus === "loading";
  const hasCandidates = uftCandidates.length > 0 || isoCandidates.length > 0;

  return (
    <div className="matches-empty-actions">
      <p className="matches-empty-actions-lead">
        Flag spares or gaps here to get discovered faster, then share your public trade list when
        you&apos;re ready.
      </p>

      {loading ? <p className="matches-empty-actions-status">Loading your collection…</p> : null}
      {errored ? (
        <p className="matches-welcome-share-error" role="alert">
          Could not load your collection. Try refreshing the page or open{" "}
          <Link to="/collection">Collection</Link>.
        </p>
      ) : null}

      {!loading && !errored && hasCandidates ? (
        <>
          {uftCandidates.length > 0 ? (
            <section className="matches-empty-section">
              <h3 className="matches-empty-section-title">Spares to mark UFT</h3>
              <ul className="matches-empty-list">
                {uftCandidates.map((row) => (
                  <ActionRow
                    key={`uft-${row.skuId}`}
                    skuId={row.skuId}
                    meta={row.extras === 1 ? "1 spare" : `${row.extras} spares · own ${row.owned}`}
                    owned={row.owned}
                    tradeFlagBySku={tradeFlagBySku}
                    busySku={mutating ? busySku : null}
                    onToggle={handleToggle}
                  />
                ))}
              </ul>
            </section>
          ) : null}

          {isoCandidates.length > 0 ? (
            <section className="matches-empty-section">
              <h3 className="matches-empty-section-title">Gaps to mark ISO</h3>
              <ul className="matches-empty-list">
                {isoCandidates.map((row) => (
                  <ActionRow
                    key={`iso-${row.skuId}`}
                    skuId={row.skuId}
                    meta="Need"
                    tradeFlagBySku={tradeFlagBySku}
                    busySku={mutating ? busySku : null}
                    onToggle={handleToggle}
                  />
                ))}
              </ul>
            </section>
          ) : null}
        </>
      ) : null}

      {!loading && !errored && !hasCandidates ? (
        <p className="matches-empty-actions-status">
          Add cards or pins in{" "}
          <Link to="/collection" className="matches-empty-inline-link">
            Collection
          </Link>{" "}
          or{" "}
          <Link to="/getting-started" className="matches-empty-inline-link">
            Getting Started
          </Link>{" "}
          to see suggestions here.
        </p>
      ) : null}

      <MatchesEmptyShare />
      <TradeQuantityIsoPrompt
        open={Boolean(isoTradePrompt)}
        skuLabel={isoTradePrompt?.skuId ? formatSkuLabel(isoTradePrompt.skuId) : undefined}
        tradeQuantity={isoTradePrompt?.tradeQuantity ?? 0}
        direction="trade-to-iso"
        onCancel={() => setIsoTradePrompt(null)}
        onConfirm={() => {
          const pending = isoTradePrompt;
          setIsoTradePrompt(null);
          if (pending) {
            void applyTradeFlag(pending.skuId, pending.flag, TRADE_FLAG_ISO);
          }
        }}
      />
    </div>
  );
}
