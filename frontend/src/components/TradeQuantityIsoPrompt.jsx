import "./TradeQuantityIsoPrompt.css";

/**
 * @param {{
 *   open: boolean,
 *   skuLabel?: string,
 *   tradeQuantity: number,
 *   direction: 'iso-to-trade' | 'trade-to-iso',
 *   onConfirm: () => void,
 *   onCancel: () => void,
 * }} props
 */
export default function TradeQuantityIsoPrompt({
  open,
  skuLabel,
  tradeQuantity,
  direction,
  onConfirm,
  onCancel,
}) {
  if (!open) {
    return null;
  }

  const title =
    direction === "iso-to-trade"
      ? "Remove ISO and offer for trade?"
      : "Mark ISO and stop offering?";

  const body =
    direction === "iso-to-trade"
      ? `You're looking for${skuLabel ? ` ${skuLabel}` : " this item"}. Remove ISO and offer ${tradeQuantity} for trade?`
      : `You're offering ${tradeQuantity} for trade. Mark ISO and set for-trade to 0?`;

  return (
    <div className="trade-qty-iso-prompt__backdrop" role="presentation">
      <div
        className="trade-qty-iso-prompt"
        role="dialog"
        aria-modal="true"
        aria-labelledby="trade-qty-iso-prompt-title"
      >
        <h2 id="trade-qty-iso-prompt-title">{title}</h2>
        <p>{body}</p>
        <div className="trade-qty-iso-prompt__actions">
          <button type="button" className="collection-bulk__button" onClick={onCancel}>
            Cancel
          </button>
          <button
            type="button"
            className="collection-bulk__button collection-bulk-visual-modal__save"
            onClick={onConfirm}
          >
            {direction === "iso-to-trade" ? "Remove ISO and save" : "Mark ISO and save"}
          </button>
        </div>
      </div>
    </div>
  );
}
