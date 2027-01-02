import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import AuthGuard from "../../components/Auth/AuthGuard";
import { useAuth } from "../../contexts/AuthContext";
import { useGuestPreview } from "../../contexts/GuestPreviewContext.jsx";
import {
  CLEARED_UFT_TOAST,
  entryMatchesTradeStatus,
  tradeStatusEmptyMessage,
} from "../../lib/tradeFlag.js";
import { DEFAULT_MATCH_KEEP_BY_LANE, subscribeUserPreferences } from "../../lib/userPreferences.js";
import { useCollectionQuantityMutations } from "../Collectibles/hooks/useCollectionQuantityMutations";
import { usePurgeSoftZeroEntriesOnMount } from "../Collectibles/hooks/usePurgeSoftZeroEntriesOnMount";
import { GuestCollectionPreview } from "../GuestPreview";
import { CollectionSummary, CollectionTable } from "./collectionPresentation.jsx";
import { buildCollectionSummary, decorateCollectionEntries } from "./collectionSummary";
import BulkCollectionTools from "./components/BulkCollectionTools";
import CollectionBackupDownload from "./components/CollectionBackupDownload";
import { useUserCollection } from "./hooks/useUserCollection";
import "./Collection.css";

function entryToCard(entry) {
  if (!entry?.cardId) return null;
  return {
    id: entry.cardId,
    collectibleType: entry.collectibleType ?? null,
    category: entry.category ?? null,
  };
}

function CollectionContent() {
  const { user } = useAuth();
  const location = useLocation();
  const ownerUid = user?.uid ?? null;
  const { entries, status, error } = useUserCollection(ownerUid);
  const loading = status === "loading";
  const { addToCollection, decrementFromCollection, setCollectionTradeQuantity } =
    useCollectionQuantityMutations();
  const [busySkuId, setBusySkuId] = useState(null);
  const [matchKeep, setMatchKeep] = useState(() => ({ ...DEFAULT_MATCH_KEEP_BY_LANE }));
  const [tradeStatusFilter, setTradeStatusFilter] = useState("all");
  const [toast, setToast] = useState(null);
  const dateFormatter = useMemo(
    () => new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }),
    [],
  );

  // Soft-zero rows linger for this visit; purge quantity-0 docs once on remount/refresh.
  usePurgeSoftZeroEntriesOnMount(ownerUid, entries, status);

  useEffect(() => {
    if (!ownerUid) {
      setMatchKeep({ ...DEFAULT_MATCH_KEEP_BY_LANE });
      return undefined;
    }
    return subscribeUserPreferences(ownerUid, (prefs) => {
      setMatchKeep(prefs.matchKeep);
    });
  }, [ownerUid]);

  const decoratedEntries = useMemo(
    () => decorateCollectionEntries(entries, dateFormatter),
    [entries, dateFormatter],
  );

  const summary = useMemo(() => buildCollectionSummary(decoratedEntries), [decoratedEntries]);
  const visibleEntries = useMemo(
    () =>
      decoratedEntries.filter((entry) =>
        entryMatchesTradeStatus(entry, tradeStatusFilter, { matchKeep }),
      ),
    [decoratedEntries, tradeStatusFilter, matchKeep],
  );

  const skuEntriesById = useMemo(() => {
    const map = new Map();
    for (const entry of decoratedEntries) {
      if (!entry?.skuId) {
        continue;
      }
      const key = String(entry.skuId).trim().toUpperCase();
      if (!map.has(key)) {
        map.set(key, []);
      }
      map.get(key).push(entry);
    }
    return map;
  }, [decoratedEntries]);

  const handlePersistTradeQuantity = useCallback(
    (args) => setCollectionTradeQuantity(args),
    [setCollectionTradeQuantity],
  );
  const tradeEmptyMessage = tradeStatusEmptyMessage(tradeStatusFilter);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 2500);
    return () => clearTimeout(timer);
  }, [toast]);

  const runRowMutation = async (entry, mutate) => {
    const card = entryToCard(entry);
    if (!card || !entry.skuId || busySkuId === entry.skuId) {
      return;
    }

    setBusySkuId(entry.skuId);
    try {
      await mutate(card);
    } catch (err) {
      console.error("Failed to update collection quantity", err);
    } finally {
      setBusySkuId(null);
    }
  };

  const handleIncrement = (entry) =>
    runRowMutation(entry, (card) =>
      addToCollection({
        card,
        finish: entry.finish ?? null,
        quantity: 1,
      }),
    );

  const handleDecrement = (entry) =>
    runRowMutation(entry, async (card) => {
      const result = await decrementFromCollection({
        card,
        finish: entry.finish ?? null,
        quantity: 1,
        deleteWhenZero: false,
      });
      if (result?.clearedUft) {
        setToast(CLEARED_UFT_TOAST);
      }
      return result;
    });

  return (
    <section className="collection-page">
      <header className="collection-page__header">
        <h1>Your Collection</h1>
        <p>
          Track progress across the Stormlight Lost Tales deck. Your saved entries update in
          real-time as you add collectibles from Firebase.
        </p>
      </header>

      {location.state?.onboardingComplete ? (
        <div className="collection-page__success" role="status">
          Collection setup complete. Your updated quantities are shown below.
        </div>
      ) : null}

      {error ? (
        <div className="collection-page__error">
          Failed to load your collection. {error.message ?? "Please try again in a moment."}
        </div>
      ) : null}

      <div className="collection-page__body">
        <BulkCollectionTools ownerUid={ownerUid} entries={entries} disabled={loading} />
        {loading ? (
          <div className="collection-page__loading">
            <div className="collection-page__loading-spinner" aria-hidden="true" />
            <p>Fetching your collectibles…</p>
          </div>
        ) : decoratedEntries.length === 0 ? (
          <div className="collection-page__empty">
            <strong>No collectibles catalogued yet</strong>
            <span>
              Browse the Collectibles page and add cards you own to start building your collection.
            </span>
            <span>Your additions will show up here right away.</span>
          </div>
        ) : (
          <>
            <CollectionSummary summary={summary} />
            <div className="collection-page__trade-filter">
              <label htmlFor="collection-trade-status">Trade status</label>
              <select
                id="collection-trade-status"
                value={tradeStatusFilter}
                onChange={(event) => setTradeStatusFilter(event.target.value)}
              >
                <option value="all">All</option>
                <option value="iso">ISO</option>
                <option value="uft">UFT</option>
                <option value="flagged">Flagged</option>
              </select>
            </div>
            {toast ? (
              <p className="collection-page__toast" role="status">
                {toast}
              </p>
            ) : null}
            {visibleEntries.length === 0 && tradeEmptyMessage ? (
              <p className="collection-page__empty-filter">{tradeEmptyMessage}</p>
            ) : (
              <CollectionTable
                entries={visibleEntries}
                skuEntriesById={skuEntriesById}
                onIncrement={handleIncrement}
                onDecrement={handleDecrement}
                busySkuId={busySkuId}
                matchKeep={matchKeep}
                onPersistTradeQuantity={handlePersistTradeQuantity}
              />
            )}
          </>
        )}
        <CollectionBackupDownload ownerUid={ownerUid} entries={entries} disabled={loading} />
      </div>
    </section>
  );
}

function CollectionPage() {
  const { user } = useAuth();
  const { isGuestPreview } = useGuestPreview();
  return (
    <AuthGuard fallback={<p>Loading collection…</p>}>
      {!user && isGuestPreview ? <GuestCollectionPreview /> : <CollectionContent />}
    </AuthGuard>
  );
}

export default CollectionPage;
