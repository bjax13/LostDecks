import { useCallback, useMemo, useRef, useState } from "react";
import CollectionReviewEditor from "../../../components/CollectionReviewEditor/CollectionReviewEditor.jsx";
import { useCollectionReviewEditor } from "../../../components/CollectionReviewEditor/useCollectionReviewEditor.js";
import { DEFAULT_MATCH_KEEP_BY_LANE } from "../../../lib/userPreferences.js";
import { useCollectionQuantityMutations } from "../../Collectibles/hooks/useCollectionQuantityMutations.js";
import {
  buildSessionChangedCollectionRows,
  COLLECTIBLE_TYPE_BOTH,
  deriveReviewStateFromEntries,
  filterGettingStartedTree,
  getDefaultExpandedReviewIds,
  gettingStartedTree,
} from "../../GettingStarted/gettingStartedCatalog";
import { applyBulkCollectionUpdate } from "../utils/bulkImport";
import { groupCollectionEntriesBySku } from "../utils/bulkImport.js";

/** @type {import('react').FC<{
 *   ownerUid: string,
 *   entries: object[],
 *   onClose: () => void,
 *   onSaved: () => void,
 * }>} */
const VisualBulkCollectionEditorModalContent = function VisualBulkCollectionEditorModalContent({
  ownerUid,
  entries,
  onClose,
  onSaved,
}) {
  const reviewTree = useMemo(
    () => filterGettingStartedTree(gettingStartedTree, COLLECTIBLE_TYPE_BOTH),
    [],
  );

  const seeded = useMemo(
    () => deriveReviewStateFromEntries(entries ?? [], reviewTree),
    [entries, reviewTree],
  );

  const [coverage, setCoverage] = useState(seeded.coverage);
  const [quantities, setQuantities] = useState(seeded.quantities);
  const sessionBaselineRef = useRef(null);
  if (sessionBaselineRef.current === null) {
    sessionBaselineRef.current = {
      coverage: { ...seeded.coverage },
      quantities: { ...seeded.quantities },
    };
  }
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [quantityView, setQuantityView] = useState("owned");
  const { setCollectionTradeQuantity } = useCollectionQuantityMutations();

  const tradeEntryBySku = useMemo(() => {
    const grouped = groupCollectionEntriesBySku(entries ?? []);
    const map = new Map();
    for (const group of grouped.values()) {
      const keeper = [...(group.docs ?? [])].sort((a, b) =>
        String(a.id).localeCompare(String(b.id)),
      )[0];
      if (!keeper?.id) continue;
      map.set(String(group.skuId).toUpperCase(), {
        id: keeper.id,
        skuId: group.skuId,
        quantity: group.quantity,
        tradeFlag: group.docs.map((d) => d.tradeFlag).find((flag) => flag) ?? null,
        ...(group.docs.some((d) => Object.hasOwn(d, "tradeQuantity"))
          ? {
              tradeQuantity: /** @type {{ tradeQuantity?: number } | undefined} */ (
                group.docs
                  .filter((d) => Object.hasOwn(d, "tradeQuantity"))
                  .sort((a, b) => String(a.id).localeCompare(String(b.id)))[0]
              )?.tradeQuantity,
            }
          : {}),
      });
    }
    return map;
  }, [entries]);

  const persistTradeQuantity = useCallback(
    (args) =>
      setCollectionTradeQuantity({
        ...args,
        analytics: { source: "manual", surface: "visual_editor" },
      }),
    [setCollectionTradeQuantity],
  );

  const editor = useCollectionReviewEditor({
    reviewTree,
    collectibleType: COLLECTIBLE_TYPE_BOTH,
    coverage,
    setCoverage,
    quantities,
    setQuantities,
    initialExpandedReviewIds: getDefaultExpandedReviewIds(seeded.coverage, reviewTree),
  });

  const handleSave = async () => {
    if (!ownerUid) return;

    setSaving(true);
    setError(null);
    try {
      const result = await applyBulkCollectionUpdate({
        ownerUid,
        rows: buildSessionChangedCollectionRows(
          coverage,
          quantities,
          sessionBaselineRef.current,
          reviewTree,
          undefined,
        ),
        existingEntries: entries ?? [],
        allowPins: true,
      });
      onSaved?.(result);
      onClose();
    } catch (saveError) {
      console.error("Visual bulk collection update failed", saveError);
      setError(saveError.message ?? "We could not update your collection. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: backdrop dismisses on pointer click
    <div className="collection-bulk-visual-modal__backdrop" onClick={onClose} role="presentation">
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: stop propagation only */}
      <div
        className="collection-bulk-visual-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="collection-bulk-visual-modal-title"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="collection-bulk-visual-modal__header">
          <div>
            <h2 id="collection-bulk-visual-modal-title">Visual collection editor</h2>
            <p>
              Adjust owned quantities or per-item for-trade counts. Owned changes apply when you
              save; for-trade edits save immediately.
            </p>
          </div>
          <button type="button" className="collection-bulk-visual-modal__close" onClick={onClose}>
            Close
          </button>
        </header>
        <div className="collection-bulk-visual-modal__body">
          <div
            className="collection-bulk-visual-modal__view-toggle"
            role="tablist"
            aria-label="Editor view"
          >
            <button
              type="button"
              role="tab"
              aria-selected={quantityView === "owned"}
              className={quantityView === "owned" ? "is-active" : ""}
              onClick={() => setQuantityView("owned")}
            >
              Owned
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={quantityView === "trade"}
              className={quantityView === "trade" ? "is-active" : ""}
              onClick={() => setQuantityView("trade")}
            >
              For trade
            </button>
          </div>
          <CollectionReviewEditor
            reviewTree={reviewTree}
            collectibleType={COLLECTIBLE_TYPE_BOTH}
            editor={editor}
            error={error}
            showFooter={false}
            quantityView={quantityView}
            matchKeep={DEFAULT_MATCH_KEEP_BY_LANE}
            tradeEntryBySku={tradeEntryBySku}
            onPersistTradeQuantity={persistTradeQuantity}
          />
        </div>
        <footer className="collection-bulk-visual-modal__footer">
          <p className="getting-started__collection-summary" role="status">
            {editor.collectionSummary}
          </p>
          <div className="collection-bulk-visual-modal__footer-actions">
            <button
              type="button"
              className="collection-bulk__button"
              onClick={onClose}
              disabled={saving}
            >
              Cancel
            </button>
            <button
              type="button"
              className="collection-bulk__button collection-bulk-visual-modal__save"
              onClick={handleSave}
              disabled={saving || !ownerUid || quantityView === "trade"}
            >
              {saving
                ? "Saving…"
                : quantityView === "trade"
                  ? "Save owned changes"
                  : "Save collection"}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
};

export default function VisualBulkCollectionEditorModal({
  isOpen,
  onClose,
  ownerUid,
  entries,
  onSaved,
  sessionKey,
}) {
  if (!isOpen) {
    return null;
  }

  return (
    <VisualBulkCollectionEditorModalContent
      key={sessionKey}
      ownerUid={ownerUid}
      entries={entries}
      onClose={onClose}
      onSaved={onSaved}
    />
  );
}
