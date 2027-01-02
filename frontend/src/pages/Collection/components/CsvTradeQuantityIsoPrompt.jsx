import "./CsvTradeQuantityIsoPrompt.css";

export default function CsvTradeQuantityIsoPrompt({
  open,
  conflictCount,
  onRemoveIso,
  onSkip,
  onCancel,
}) {
  if (!open) {
    return null;
  }

  return (
    <div className="csv-tq-iso-prompt__backdrop" role="presentation">
      <div
        className="csv-tq-iso-prompt"
        role="dialog"
        aria-modal="true"
        aria-labelledby="csv-tq-iso-prompt-title"
      >
        <h2 id="csv-tq-iso-prompt-title">ISO conflicts in CSV</h2>
        <p>
          {conflictCount} row{conflictCount === 1 ? "" : "s"} offer copies for trade while still
          marked ISO. Remove ISO for those rows and import, or skip them (those rows will not change
          your collection).
        </p>
        <div className="csv-tq-iso-prompt__actions">
          <button type="button" className="collection-bulk__button" onClick={onCancel}>
            Cancel upload
          </button>
          <button type="button" className="collection-bulk__button" onClick={onSkip}>
            Skip conflicting rows
          </button>
          <button
            type="button"
            className="collection-bulk__button collection-bulk-visual-modal__save"
            onClick={onRemoveIso}
          >
            Remove ISO and import these rows
          </button>
        </div>
      </div>
    </div>
  );
}
