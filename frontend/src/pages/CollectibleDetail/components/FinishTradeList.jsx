import { useEffect, useRef, useState } from "react";
import InfoBubble from "../../../components/InfoBubble.jsx";
import TradeQuantityIsoPrompt from "../../../components/TradeQuantityIsoPrompt.jsx";
import TradeQuantityStepper from "../../../components/TradeQuantityStepper.jsx";
import { resolveSkuId } from "../../../data/collectibles";
import { pickExplicitTradeQuantityFromDocs } from "../../../lib/tradeableCount.js";
import {
  normalizeTradeFlag,
  TRADE_STATUS_HELP,
  TRADE_STATUS_SAVE_ERROR,
  TRADE_STATUS_UFT_HINT,
} from "../../../lib/tradeFlag.js";
import { storedTradeQuantityForEntry } from "../../../lib/tradeQuantityUi.js";
import { DEFAULT_MATCH_KEEP_BY_LANE } from "../../../lib/userPreferences.js";
import AddToCollectionButton, {
  formatFinishLabel,
} from "../../Collectibles/components/AddToCollectionButton";
import { useCollectionQuantityMutations } from "../../Collectibles/hooks/useCollectionQuantityMutations";

function isPinCollectible(item) {
  return item?.collectibleType === "pin" || item?.category === "pin";
}

function TradeStatusSwitch({
  name,
  value,
  quantity,
  loading,
  onChange,
  explicitTradeQuantity,
  skuLabel,
}) {
  const [draft, setDraft] = useState(null);
  const [saveError, setSaveError] = useState(false);
  const [isoPrompt, setIsoPrompt] = useState(false);
  const shown = draft ?? value;
  const uftDisabled = quantity < 1;
  const prevValueRef = useRef(value);

  useEffect(() => {
    if (draft == null) return;
    if (value === draft) {
      setDraft(null);
      return;
    }
    if (uftDisabled && draft === "uft") {
      setDraft(null);
    }
  }, [draft, value, uftDisabled]);

  useEffect(() => {
    const prev = prevValueRef.current;
    if (prev === value) return;
    prevValueRef.current = value;
    setDraft((current) => (current != null && current !== value ? null : current));
  }, [value]);

  async function applySelection(next) {
    setDraft(next);
    setSaveError(false);
    try {
      await onChange(next);
    } catch {
      setDraft(null);
      setSaveError(true);
    }
  }

  async function select(next) {
    if (loading || next === shown) return;
    if (next === "uft" && uftDisabled) return;
    if (
      next === "iso" &&
      typeof explicitTradeQuantity === "number" &&
      explicitTradeQuantity > 0 &&
      value !== "iso"
    ) {
      setIsoPrompt(true);
      return;
    }
    await applySelection(next);
  }

  const options = [
    { value: "none", label: "None" },
    { value: "iso", label: "ISO" },
    { value: "uft", label: "UFT", disabled: uftDisabled },
  ];

  return (
    <div className="trade-status">
      <div className="trade-status__legend">
        Trade status
        <InfoBubble label="About trade status" placement="end">
          {TRADE_STATUS_HELP}
        </InfoBubble>
      </div>
      <div className="trade-status__options" role="radiogroup" aria-label="Trade status">
        {options.map((option) => (
          <label key={option.value} className="trade-status__option">
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={shown === option.value}
              disabled={loading || option.disabled}
              onChange={() => select(option.value)}
            />
            {option.label}
          </label>
        ))}
      </div>
      {uftDisabled ? <p className="trade-status__hint">{TRADE_STATUS_UFT_HINT}</p> : null}
      {saveError ? <p className="trade-status__error">{TRADE_STATUS_SAVE_ERROR}</p> : null}
      <TradeQuantityIsoPrompt
        open={isoPrompt}
        skuLabel={skuLabel}
        tradeQuantity={explicitTradeQuantity ?? 0}
        direction="trade-to-iso"
        onCancel={() => setIsoPrompt(false)}
        onConfirm={() => {
          setIsoPrompt(false);
          void applySelection("iso");
        }}
      />
    </div>
  );
}

function readQuantity(entry) {
  const candidates = [entry?.quantity, entry?.count, entry?.copies, entry?.total];
  for (const candidate of candidates) {
    if (typeof candidate === "number" && Number.isFinite(candidate)) {
      return Math.max(0, candidate);
    }
  }
  return 0;
}

function quantityForSku(entries, skuId) {
  let total = 0;
  for (const entry of entries) {
    if (entry?.skuId !== skuId) continue;
    total += readQuantity(entry);
  }
  return total;
}

function flagForSku(entries, skuId) {
  for (const entry of entries) {
    if (entry?.skuId !== skuId) continue;
    const flag = normalizeTradeFlag(entry.tradeFlag);
    if (flag) return flag;
  }
  return "none";
}

function tradeEntryForSku(entries, skuId) {
  const skuEntries = entries.filter((entry) => entry?.skuId === skuId);
  const quantity = quantityForSku(entries, skuId);
  const flag = flagForSku(entries, skuId);
  const keeper =
    [...skuEntries].sort((a, b) => String(a.id).localeCompare(String(b.id)))[0] ?? skuEntries[0];
  const explicit = pickExplicitTradeQuantityFromDocs(skuEntries);
  return {
    id: keeper?.id,
    skuId,
    quantity,
    tradeFlag: flag === "none" ? null : flag,
    ...(explicit !== undefined ? { tradeQuantity: explicit } : {}),
  };
}

/** @param {{ card: object, entries: object[], loading?: boolean, ownedBySkuId: object, matchKeep?: object }} props */
export default function FinishTradeList({ card, entries, loading, ownedBySkuId, matchKeep }) {
  const controlsDisabled = Boolean(loading);
  const { setCollectionTradeFlag, setCollectionTradeQuantity } = useCollectionQuantityMutations();
  const keepPrefs = matchKeep ?? DEFAULT_MATCH_KEEP_BY_LANE;
  const pin = isPinCollectible(card);
  const rows = pin
    ? [
        {
          key: "pin",
          label: card.displayName || "Pin",
          finish: null,
          skuId: resolveSkuId(card, null),
        },
      ]
    : (card.finishes ?? []).map((finish) => ({
        key: finish,
        label: formatFinishLabel(finish),
        finish,
        skuId: resolveSkuId(card, finish),
      }));

  return (
    <div className="finish-trade-list">
      {rows.map((row) => {
        const quantity = row.skuId ? quantityForSku(entries, row.skuId) : 0;
        const flag = row.skuId ? flagForSku(entries, row.skuId) : "none";
        const tradeEntry = row.skuId ? tradeEntryForSku(entries, row.skuId) : null;
        const explicitTradeQuantity = tradeEntry
          ? storedTradeQuantityForEntry(tradeEntry)
          : undefined;
        return (
          <div key={row.key} className="finish-trade-row">
            <div className="finish-trade-row__main">
              <span className="finish-trade-row__name">{row.label}</span>
              <span className="finish-trade-row__qty">{controlsDisabled ? "—" : quantity}</span>
            </div>
            <div className="finish-trade-row__controls">
              <AddToCollectionButton
                collectible={card}
                variant="card"
                onlyFinish={row.finish}
                ownedBySkuId={ownedBySkuId}
                deleteWhenZero={false}
                interactionDisabled={controlsDisabled}
              />
              <TradeStatusSwitch
                name={`trade-status-${row.skuId || row.key}`}
                value={flag}
                quantity={quantity}
                loading={loading}
                skuLabel={row.label}
                explicitTradeQuantity={explicitTradeQuantity}
                onChange={(next) =>
                  setCollectionTradeFlag({
                    card,
                    finish: row.finish,
                    tradeFlag: next === "none" ? null : next,
                  })
                }
              />
              {row.skuId && tradeEntry ? (
                <TradeQuantityStepper
                  entry={tradeEntry}
                  skuEntries={entries.filter((rowEntry) => rowEntry?.skuId === row.skuId)}
                  matchKeep={keepPrefs}
                  disabled={controlsDisabled}
                  skuLabel={row.label}
                  onPersist={(args) =>
                    setCollectionTradeQuantity({
                      ...args,
                      analytics: { source: "manual", surface: "detail" },
                    })
                  }
                />
              ) : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}
