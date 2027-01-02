import { useEffect, useId, useMemo, useRef, useState } from "react";
import { CollectionEntryChangedError } from "../lib/collectionEntryChangedError.js";
import { TRADE_FLAG_ISO } from "../lib/tradeFlag.js";
import {
  automaticTradeCountForEntry,
  buildSkuGroupedTradeEntry,
  buildTradeQuantityExpectedSnapshot,
  buildTradeQuantityExpectedSnapshotFromSkuGroup,
  isCustomTradeQuantity,
  storedTradeQuantityForEntry,
} from "../lib/tradeQuantityUi.js";
import TradeQuantityIsoPrompt from "./TradeQuantityIsoPrompt.jsx";
import "./TradeQuantityStepper.css";

function clampInt(value, min, max) {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

/**
 * @param {{
 *   entry: object,
 *   skuEntries?: object[],
 *   matchKeep: object,
 *   disabled?: boolean,
 *   skuLabel?: string,
 *   onPersist: (args: object) => Promise<void>,
 *   surface?: string,
 * }} props
 */
export default function TradeQuantityStepper({
  entry,
  skuEntries,
  matchKeep,
  disabled = false,
  skuLabel,
  onPersist,
}) {
  const tradeEntry = useMemo(
    () => buildSkuGroupedTradeEntry(entry, skuEntries?.length ? skuEntries : undefined),
    [entry, skuEntries],
  );

  const owned = Math.max(0, Math.floor(tradeEntry?.quantity ?? 0));
  const custom = isCustomTradeQuantity(tradeEntry);
  const explicit = storedTradeQuantityForEntry(tradeEntry);
  const automatic = automaticTradeCountForEntry(tradeEntry, matchKeep);
  const displayed = custom ? (explicit ?? 0) : automatic;

  const [draft, setDraft] = useState(String(displayed));
  const [modeLabel, setModeLabel] = useState(custom ? "Custom" : "Automatic");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [isoPrompt, setIsoPrompt] = useState(null);
  const expectedRef = useRef(
    skuEntries?.length
      ? buildTradeQuantityExpectedSnapshotFromSkuGroup(entry, skuEntries)
      : buildTradeQuantityExpectedSnapshot(tradeEntry),
  );
  const inputId = useId();

  useEffect(() => {
    expectedRef.current = skuEntries?.length
      ? buildTradeQuantityExpectedSnapshotFromSkuGroup(entry, skuEntries)
      : buildTradeQuantityExpectedSnapshot(tradeEntry);
    const nextCustom = isCustomTradeQuantity(tradeEntry);
    const nextDisplayed = nextCustom
      ? (storedTradeQuantityForEntry(tradeEntry) ?? 0)
      : automaticTradeCountForEntry(tradeEntry, matchKeep);
    setDraft(String(nextDisplayed));
    setModeLabel(nextCustom ? "Custom" : "Automatic");
  }, [entry, skuEntries, tradeEntry, matchKeep]);

  if (owned <= 0) {
    return <span className="trade-quantity-stepper__mode">—</span>;
  }

  const refreshExpectedAfterPersist = (payload) => {
    const nextGrouped = {
      ...tradeEntry,
      tradeFlag: payload.removeIso && payload.tradeQuantity > 0 ? null : tradeEntry.tradeFlag,
    };
    if (payload.reset) {
      delete nextGrouped.tradeQuantity;
    } else if (typeof payload.tradeQuantity === "number") {
      nextGrouped.tradeQuantity = payload.tradeQuantity;
    }
    expectedRef.current = buildTradeQuantityExpectedSnapshot(nextGrouped);
  };

  const runPersist = async (payload) => {
    setSaving(true);
    setError(null);
    try {
      await onPersist({
        ...payload,
        expected: expectedRef.current,
        documentId: entry.id,
        skuId: entry.skuId,
      });
      refreshExpectedAfterPersist(payload);
    } catch (err) {
      if (err instanceof CollectionEntryChangedError || err?.code === "concurrent-edit") {
        setError(err.message);
      } else {
        setError(err?.message ?? "Couldn't save, try again.");
      }
      throw err;
    } finally {
      setSaving(false);
    }
  };

  const commitCount = async (nextCount, { removeIso = false, reset = false } = {}) => {
    if (tradeEntry.tradeFlag === TRADE_FLAG_ISO && nextCount > 0 && !removeIso) {
      setIsoPrompt({ tradeQuantity: nextCount, direction: "iso-to-trade" });
      return;
    }
    await runPersist({ tradeQuantity: nextCount, reset, removeIso });
    setModeLabel(reset ? "Automatic" : "Custom");
    if (!reset) {
      setDraft(String(nextCount));
    }
  };

  const applyDelta = (delta) => {
    const current = clampInt(draft, 0, owned);
    const next = clampInt(current + delta, 0, owned);
    if (next === current && !custom && delta !== 0) {
      void commitCount(next).catch(() => {});
      return;
    }
    if (next === current) {
      return;
    }
    void commitCount(next).catch(() => {});
  };

  const handleInputBlur = () => {
    const parsed = clampInt(draft, 0, owned);
    if (String(parsed) !== draft) {
      setDraft(String(parsed));
    }
    const baseline = custom ? (explicit ?? 0) : automatic;
    if (parsed === baseline && custom) {
      return;
    }
    if (!custom && parsed === automatic) {
      return;
    }
    void commitCount(parsed).catch(() => {});
  };

  const handleReset = () => {
    const preview = automaticTradeCountForEntry(tradeEntry, matchKeep);
    void runPersist({ reset: true }).then(() => {
      setModeLabel("Automatic");
      setDraft(String(preview));
    });
  };

  const interactionDisabled = disabled || saving || !entry?.id || !entry?.skuId;

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: prevent collection row navigation
    <div
      className="trade-quantity-stepper"
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => event.stopPropagation()}
    >
      <div className="trade-quantity-stepper__label-row">
        <span>For trade</span>
        <span className="trade-quantity-stepper__mode">{modeLabel}</span>
      </div>
      <div className="trade-quantity-stepper__controls">
        <button
          type="button"
          className="trade-quantity-stepper__button"
          disabled={interactionDisabled || Number(draft) <= 0}
          aria-label="Decrease for-trade count"
          onClick={() => applyDelta(-1)}
        >
          −
        </button>
        <input
          id={inputId}
          className="trade-quantity-stepper__input"
          type="number"
          min={0}
          max={owned}
          step={1}
          inputMode="numeric"
          value={draft}
          disabled={interactionDisabled}
          aria-label={`For-trade count, maximum ${owned}`}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={handleInputBlur}
        />
        <button
          type="button"
          className="trade-quantity-stepper__button"
          disabled={interactionDisabled || Number(draft) >= owned}
          aria-label="Increase for-trade count"
          onClick={() => applyDelta(1)}
        >
          +
        </button>
      </div>
      {custom ? (
        <button
          type="button"
          className="trade-quantity-stepper__reset"
          disabled={interactionDisabled}
          onClick={handleReset}
        >
          Reset to automatic ({automatic})
        </button>
      ) : null}
      {error ? <p className="trade-quantity-stepper__error">{error}</p> : null}
      <TradeQuantityIsoPrompt
        open={Boolean(isoPrompt)}
        skuLabel={skuLabel}
        tradeQuantity={isoPrompt?.tradeQuantity ?? 0}
        direction={isoPrompt?.direction ?? "iso-to-trade"}
        onCancel={() => setIsoPrompt(null)}
        onConfirm={async () => {
          const qty = isoPrompt?.tradeQuantity ?? 0;
          setIsoPrompt(null);
          try {
            await runPersist({ tradeQuantity: qty, removeIso: true });
            setModeLabel("Custom");
            setDraft(String(qty));
          } catch {
            // error state set in runPersist
          }
        }}
      />
    </div>
  );
}
