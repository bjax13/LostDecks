import { useNavigate } from "react-router-dom";
import PinImage from "../../components/PinImage/PinImage.jsx";
import TradeFlagTag from "../../components/TradeFlagTag.jsx";
import TradeQuantityStepper from "../../components/TradeQuantityStepper.jsx";
import { datasetMeta, getCollectibleRecord, isRetiredPinId } from "../../data/collectibles";
import { collectibleDetailPath } from "../../lib/collectibleDetailPath";
import { tradeFlagTagLabel } from "../../lib/tradeQuantityUi.js";
import CollectibleDetailsLink from "../Collectibles/components/CollectibleDetailsLink";
import { categoryLabels } from "../Collectibles/constants";

export function normalizeQuantity(entry) {
  const candidates = [entry.quantity, entry.count, entry.copies, entry.total];
  for (const candidate of candidates) {
    if (typeof candidate === "number" && Number.isFinite(candidate)) {
      return candidate;
    }
  }
  return 1;
}

export function resolveTimestamp(entry) {
  const possible = entry.updatedAt ?? entry.acquiredAt ?? entry.createdAt ?? null;
  if (!possible) {
    return null;
  }

  if (typeof possible.toDate === "function") {
    try {
      return possible.toDate();
    } catch (err) {
      console.warn("Failed to convert Firestore timestamp", err);
    }
  }

  if (possible instanceof Date) {
    return possible;
  }

  const date = new Date(possible);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDate(date, formatter) {
  if (!date) {
    return null;
  }
  try {
    return formatter.format(date);
  } catch (err) {
    console.warn("Failed to format date", err);
    return date.toISOString();
  }
}

export function SummaryStat({ label, value, sublabel }) {
  return (
    <div className="collection-summary__stat">
      <span className="collection-summary__stat-label">{label}</span>
      <span className="collection-summary__stat-value">{value}</span>
      {sublabel ? <span className="collection-summary__stat-sub">{sublabel}</span> : null}
    </div>
  );
}

export function CollectionSummary({ summary }) {
  const completionPercent = Math.round(summary.completionRate * 100);

  const finishEntries = Object.entries(summary.finishCounts).sort(([a], [b]) => a.localeCompare(b));
  const categoryEntries = Object.entries(summary.categoryCounts).sort(([a], [b]) =>
    a.localeCompare(b),
  );
  const storyProgress = summary.progressBreakdowns?.stories ?? [];
  const heraldProgress = summary.progressBreakdowns?.heralds ?? [];
  const pinProgress = summary.progressBreakdowns?.pins ?? [];

  return (
    <section className="collection-summary" aria-label="Collection summary">
      <div className="collection-summary__grid">
        <SummaryStat
          label="Unique Cards"
          value={`${summary.uniqueCardCount} / ${datasetMeta.totalUniqueCards}`}
          sublabel="Tracked in your set"
        />
        <SummaryStat
          label="Total Copies"
          value={summary.totalQuantity}
          sublabel="Across all finishes"
        />
        <SummaryStat
          label="Distinct SKUs"
          value={summary.uniqueSkuCount}
          sublabel="Unique printings tracked"
        />
      </div>

      <div className="collection-summary__progress">
        <div className="collection-summary__progress-track">
          <div
            className="collection-summary__progress-bar"
            style={{ width: `${completionPercent}%` }}
          />
        </div>
        <span className="collection-summary__progress-label">
          {completionPercent}% of the Stormlight Lost Tales set catalogued
        </span>
      </div>

      {(storyProgress.length > 0 || heraldProgress.length > 0 || pinProgress.length > 0) && (
        <div className="collection-summary__subset-progress">
          {storyProgress.map((story) => (
            <div key={story.code} className="collection-summary__subset-card">
              <h3 className="collection-summary__subset-heading">{story.title}</h3>
              <ul className="collection-summary__subset-list">
                {story.items.map((item) => (
                  <li key={item.key} className="collection-summary__subset-item">
                    <div className="collection-summary__subset-meta">
                      <span>{item.label}</span>
                      <span>
                        {item.owned} / {item.total}
                      </span>
                    </div>
                    <div
                      className="collection-summary__subset-track"
                      role="progressbar"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={item.percent}
                    >
                      <div
                        className="collection-summary__subset-bar"
                        style={{ width: `${item.percent}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          {heraldProgress.length > 0 ? (
            <div className="collection-summary__subset-card">
              <h3 className="collection-summary__subset-heading">Heralds</h3>
              <ul className="collection-summary__subset-list">
                {heraldProgress.map((item) => (
                  <li key={item.key} className="collection-summary__subset-item">
                    <div className="collection-summary__subset-meta">
                      <span>{item.label}</span>
                      <span>
                        {item.owned} / {item.total}
                      </span>
                    </div>
                    <div
                      className="collection-summary__subset-track"
                      role="progressbar"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={item.percent}
                    >
                      <div
                        className="collection-summary__subset-bar"
                        style={{ width: `${item.percent}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {pinProgress.length > 0 ? (
            <div className="collection-summary__subset-card">
              <h3 className="collection-summary__subset-heading">Pins</h3>
              <ul className="collection-summary__subset-list">
                {pinProgress.map((item) => (
                  <li key={item.key} className="collection-summary__subset-item">
                    <div className="collection-summary__subset-meta">
                      <span>{item.label}</span>
                      <span>
                        {item.owned} / {item.total}
                      </span>
                    </div>
                    <div
                      className="collection-summary__subset-track"
                      role="progressbar"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={item.percent}
                    >
                      <div
                        className="collection-summary__subset-bar"
                        style={{ width: `${item.percent}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      )}

      {(finishEntries.length > 0 || categoryEntries.length > 0) && (
        <div className="collection-summary__breakdowns">
          {finishEntries.length > 0 && (
            <div className="collection-summary__list">
              <span className="collection-summary__list-title">Finishes</span>
              {finishEntries.map(([finish, count]) => (
                <span key={finish} className="collection-summary__chip">
                  <span>{finish}</span>
                  <span className="collection-summary__chip-count">{count}</span>
                </span>
              ))}
            </div>
          )}
          {categoryEntries.length > 0 && (
            <div className="collection-summary__list">
              <span className="collection-summary__list-title">Categories</span>
              {categoryEntries.map(([category, count]) => (
                <span key={category} className="collection-summary__chip">
                  <span>{categoryLabels[category] ?? category}</span>
                  <span className="collection-summary__chip-count">{count}</span>
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

/**
 * @param {{
 *   entries: object[],
 *   onIncrement?: (entry: object) => void,
 *   onDecrement?: (entry: object) => void,
 *   busySkuId?: string | null,
 *   readOnly?: boolean,
 *   skuEntriesById?: Map<string, object[]>,
 *   matchKeep?: object,
 *   onPersistTradeQuantity?: (args: object) => Promise<void>,
 * }} props
 */
export function CollectionTable({
  entries,
  skuEntriesById,
  onIncrement,
  onDecrement,
  busySkuId = null,
  readOnly = false,
  matchKeep,
  onPersistTradeQuantity,
}) {
  const navigate = useNavigate();
  const actionsLocked = Boolean(busySkuId);

  const handleRowClick = (entry, event) => {
    // Don't navigate if clicking on interactive elements
    if (event.target.closest("button, a, input, select, textarea")) {
      return;
    }

    const path = collectibleDetailPath(entry.cardId, entry.skuId);
    if (path) {
      navigate(path);
    }
  };

  const isBusy = (entry) => Boolean(busySkuId && entry.skuId && busySkuId === entry.skuId);
  const canMutate = (entry) => Boolean(entry.cardId);
  const pinRecord = (entry) => {
    const id = entry?.cardId;
    if (entry?.collectibleType === "pin" || entry?.category === "pin") {
      return getCollectibleRecord(id) ?? { id, displayName: entry.displayName, image: entry.image };
    }
    if (typeof id === "string" && /^PIN-[A-Z0-9]{2,6}-\d{2,3}$/.test(id)) {
      return getCollectibleRecord(id) ?? { id, displayName: entry.displayName, image: entry.image };
    }
    return null;
  };

  return (
    <div
      className="collection-table__wrapper"
      aria-busy={actionsLocked || undefined}
      data-actions-locked={actionsLocked ? "" : undefined}
    >
      <table className="collection-table">
        <thead>
          <tr>
            <th scope="col">Card</th>
            <th scope="col">Category</th>
            <th scope="col">Finish</th>
            <th scope="col">Quantity</th>
            {readOnly ? null : <th scope="col">For trade</th>}
            <th scope="col">Last Updated</th>
            {readOnly ? null : <th scope="col">Actions</th>}
            <th scope="col">Details</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => {
            const pin = pinRecord(entry);
            return (
              <tr
                key={entry.id}
                className={
                  !readOnly && !actionsLocked && (entry.cardId || entry.skuId)
                    ? "collection-table__row--clickable"
                    : ""
                }
                onClick={
                  readOnly || actionsLocked ? undefined : (event) => handleRowClick(entry, event)
                }
              >
                <td data-label="Card">
                  <div className="collection-table__identity">
                    {pin ? (
                      <PinImage
                        pinId={pin.id}
                        name={entry.displayName}
                        image={pin.image}
                        variant="row"
                      />
                    ) : null}
                    <div className="collection-table__card">
                      <span className="collection-table__card-name">{entry.displayName}</span>
                      <div className="collection-table__card-meta">
                        {entry.cardId ? <span>{entry.cardId}</span> : null}
                        {entry.storyTitle ? <span>{entry.storyTitle}</span> : null}
                        {entry.binderLabel ? <span>{entry.binderLabel}</span> : null}
                      </div>
                      {entry.detail ? (
                        <span className="collection-table__card-detail">{entry.detail}</span>
                      ) : null}
                    </div>
                  </div>
                </td>
                <td data-label="Category">
                  <span className="collection-table__badge">{entry.categoryLabel}</span>
                </td>
                <td data-label="Finish">
                  <div className="collection-table__finish">
                    <div className="collection-table__finish-line">
                      {entry.finish ? (
                        <span className="collection-table__finish-chip">{entry.finish}</span>
                      ) : (
                        <span>—</span>
                      )}
                      {tradeFlagTagLabel(entry, matchKeep, { inOwnCollection: true }) ? (
                        <TradeFlagTag
                          flag={entry.tradeFlag}
                          label={tradeFlagTagLabel(entry, matchKeep, { inOwnCollection: true })}
                        />
                      ) : null}
                    </div>
                    {entry.skuId ? (
                      <span className="collection-table__sku">{entry.skuId}</span>
                    ) : null}
                  </div>
                </td>
                <td data-label="Quantity">
                  <span className="collection-table__quantity">{entry.quantity}</span>
                </td>
                {readOnly ? null : (
                  <td data-label="For trade">
                    {onPersistTradeQuantity ? (
                      <TradeQuantityStepper
                        entry={entry}
                        skuEntries={
                          entry.skuId
                            ? skuEntriesById?.get(String(entry.skuId).trim().toUpperCase())
                            : undefined
                        }
                        matchKeep={matchKeep}
                        disabled={actionsLocked || isBusy(entry) || !canMutate(entry)}
                        skuLabel={entry.displayName}
                        onPersist={(args) =>
                          onPersistTradeQuantity({
                            ...args,
                            analytics: { source: "manual", surface: "collection" },
                          })
                        }
                      />
                    ) : null}
                  </td>
                )}
                <td data-label="Last updated">
                  <div className="collection-table__updated">
                    <span>{entry.updatedAtLabel ?? "—"}</span>
                    {entry.notes ? (
                      <span className="collection-table__notes">{entry.notes}</span>
                    ) : null}
                  </div>
                </td>
                {readOnly ? null : (
                  <td data-label="Actions">
                    <div className="collection-table__actions">
                      <button
                        type="button"
                        className={`collection-table__action-button${
                          isBusy(entry) ? " is-updating" : ""
                        }`}
                        disabled={
                          !canMutate(entry) || actionsLocked || isBusy(entry) || entry.quantity <= 0
                        }
                        aria-busy={isBusy(entry) || undefined}
                        onClick={() => onDecrement?.(entry)}
                        aria-label={`Decrease quantity for ${entry.displayName}`}
                      >
                        −1
                      </button>
                      <button
                        type="button"
                        className={`collection-table__action-button${
                          isBusy(entry) ? " is-updating" : ""
                        }`}
                        disabled={
                          !canMutate(entry) ||
                          actionsLocked ||
                          isBusy(entry) ||
                          isRetiredPinId(entry.skuId) ||
                          isRetiredPinId(entry.cardId)
                        }
                        aria-busy={isBusy(entry) || undefined}
                        onClick={() => onIncrement?.(entry)}
                        aria-label={`Increase quantity for ${entry.displayName}`}
                      >
                        +1
                      </button>
                    </div>
                  </td>
                )}
                <td className="collection-table__details" data-label="Details">
                  <CollectibleDetailsLink
                    collectibleId={entry.cardId}
                    skuId={entry.skuId}
                    name={entry.displayName}
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
