import { useEffect, useMemo, useState } from "react";
import {
  BULK_IMPORT_APPLIED,
  ISO_UFT_COPIED,
  TRADE_QUANTITY_CONFLICT,
  TRADE_QUANTITY_SET,
} from "../../../analytics/events.js";
import { captureEvent } from "../../../analytics/posthog.js";
import { useAuth } from "../../../contexts/AuthContext.jsx";
import { useTradeShare } from "../../../hooks/useTradeShare.js";
import {
  DEFAULT_MATCH_KEEP_BY_LANE,
  subscribeUserPreferences,
} from "../../../lib/userPreferences.js";
import {
  applyBulkCollectionUpdate,
  createStoryDeckCollectionCsv,
  findCsvTradeQuantityIsoConflicts,
  parseBulkCollectionCsv,
} from "../utils/bulkImport";
import AiPhotoImportPanel from "./AiPhotoImportPanel.jsx";
import CsvTradeQuantityIsoPrompt from "./CsvTradeQuantityIsoPrompt.jsx";
import IsoUftPostModal from "./IsoUftPostModal.jsx";
import VisualBulkCollectionEditorModal from "./VisualBulkCollectionEditorModal.jsx";

function formatSummaryCount(count, singular, plural) {
  if (count === 0) {
    return null;
  }
  const label = count === 1 ? singular : plural;
  return `${count} ${label}`;
}

function combineSummary(report) {
  const segments = [
    formatSummaryCount(report.created ?? 0, "new entry", "new entries"),
    formatSummaryCount(report.updated ?? 0, "update", "updates"),
    formatSummaryCount(report.deleted ?? 0, "removal", "removals"),
  ].filter(Boolean);

  if (segments.length === 0) {
    return "No changes were necessary.";
  }

  if (segments.length === 1) {
    return segments[0];
  }

  return `${segments.slice(0, -1).join(", ")} and ${segments.at(-1)}`;
}

const CSV_DOWNLOADS = [
  {
    mode: "zeros",
    label: "Empty template (all 0s)",
    filename: "lost-tales-collection-empty.csv",
  },
  {
    mode: "ones",
    label: "Full-set template (all 1s)",
    filename: "lost-tales-collection-full-set.csv",
  },
  {
    mode: "current",
    label: "Story Deck quantities (current)",
    filename: "lost-tales-collection-current.csv",
  },
];

function downloadCsv(filename, csv) {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export default function BulkCollectionTools({ ownerUid, entries, disabled }) {
  const { user } = useAuth();
  const [processing, setProcessing] = useState(false);
  const [report, setReport] = useState(null);
  const [issues, setIssues] = useState([]);
  const [error, setError] = useState(null);
  const [matchKeep, setMatchKeep] = useState(() => ({ ...DEFAULT_MATCH_KEEP_BY_LANE }));
  const [publicShareId, setPublicShareId] = useState("");
  const [discordHandle, setDiscordHandle] = useState("");
  const [matchRegion, setMatchRegion] = useState("");

  useEffect(() => {
    if (!ownerUid) {
      setMatchKeep({ ...DEFAULT_MATCH_KEEP_BY_LANE });
      setPublicShareId("");
      setDiscordHandle("");
      setMatchRegion("");
      return undefined;
    }
    return subscribeUserPreferences(ownerUid, (prefs) => {
      setMatchKeep(prefs.matchKeep);
      setPublicShareId(prefs.publicShareId || "");
      setDiscordHandle(prefs.discordHandle || "");
      setMatchRegion(prefs.matchRegion || "");
    });
  }, [ownerUid]);

  const existingEntries = useMemo(() => entries ?? [], [entries]);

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
    error: shareError,
    enableShare,
    refreshShare,
    revokeShare,
  } = useTradeShare({
    userId: ownerUid,
    entries: existingEntries,
    matchKeep,
    displayName: shareDisplayName,
    discordHandle,
    region: matchRegion,
    publicShareId,
  });

  const [lastFileName, setLastFileName] = useState("");
  const [postStatus, setPostStatus] = useState(null);
  const [postError, setPostError] = useState(null);
  const [isPostModalOpen, setIsPostModalOpen] = useState(false);
  const [isVisualEditorOpen, setIsVisualEditorOpen] = useState(false);
  const [visualEditorSession, setVisualEditorSession] = useState(0);
  const [visualReport, setVisualReport] = useState(null);
  const [csvIsoPrompt, setCsvIsoPrompt] = useState(null);

  const handleDownloadCsv = (mode, filename) => {
    if (!ownerUid || processing) {
      return;
    }

    const csv = createStoryDeckCollectionCsv({
      mode,
      entries: existingEntries,
    });
    downloadCsv(filename, csv);
  };

  const applyCsvRows = async (rows, resolveIsoTradeQuantityConflicts) => {
    const result = await applyBulkCollectionUpdate({
      ownerUid,
      rows,
      existingEntries,
      resolveIsoTradeQuantityConflicts,
    });
    const isoResolved =
      resolveIsoTradeQuantityConflicts === "remove"
        ? findCsvTradeQuantityIsoConflicts(rows, existingEntries).length
        : 0;
    if (isoResolved > 0) {
      captureEvent(TRADE_QUANTITY_CONFLICT, {
        reason: "iso",
        source: "csv",
        outcome: "resolved",
      });
    }
    captureEvent(TRADE_QUANTITY_SET, {
      source: "csv",
      surface: "csv",
      lane: "mixed",
      itemCount: rows.length,
      zeroCount: 0,
      isoConflictsResolved: isoResolved,
    });
    captureEvent(BULK_IMPORT_APPLIED, {
      created: result.created ?? 0,
      updated: result.updated ?? 0,
      deleted: result.deleted ?? 0,
    });
    setReport(result);
    setIssues(result.issues ?? []);
    return result;
  };

  const handleFileChange = async (event) => {
    const file = event.target.files?.[0];
    if (!file || !ownerUid) {
      return;
    }

    setReport(null);
    setVisualReport(null);
    setIssues([]);
    setError(null);
    setLastFileName(file.name);

    try {
      const text = await file.text();
      const rows = parseBulkCollectionCsv(text);

      if (rows.length === 0) {
        setError("The uploaded file did not contain any collection updates.");
        return;
      }

      const conflicts = findCsvTradeQuantityIsoConflicts(rows, existingEntries);
      if (conflicts.length > 0) {
        setCsvIsoPrompt({ rows, conflictCount: conflicts.length });
        return;
      }

      setProcessing(true);
      await applyCsvRows(rows, "remove");
    } catch (err) {
      console.error("Bulk collection upload failed", err);
      setError(err.message ?? "Failed to process the uploaded file.");
    } finally {
      setProcessing(false);
      if (event.target) {
        event.target.value = "";
      }
    }
  };

  const closeCsvIsoPrompt = () => {
    setCsvIsoPrompt(null);
    setProcessing(false);
  };

  const runCsvWithIsoResolution = async (resolveIsoTradeQuantityConflicts) => {
    if (!csvIsoPrompt?.rows) {
      return;
    }
    setProcessing(true);
    setError(null);
    try {
      await applyCsvRows(csvIsoPrompt.rows, resolveIsoTradeQuantityConflicts);
    } catch (err) {
      console.error("Bulk collection upload failed", err);
      setError(err.message ?? "Failed to process the uploaded file.");
    } finally {
      closeCsvIsoPrompt();
    }
  };

  const handleOpenPostModal = () => {
    if (!ownerUid || processing || disabled) {
      return;
    }

    setPostStatus(null);
    setPostError(null);
    setIsPostModalOpen(true);
  };

  const handlePostCopied = ({ skippedEntries, format, includeLink }) => {
    captureEvent(ISO_UFT_COPIED, {
      skippedEntries: skippedEntries ?? 0,
      format,
      includeLink,
    });
    setPostStatus(
      skippedEntries > 0
        ? `Copied ISO/UFT post. ${skippedEntries} entries without a valid SKU were skipped.`
        : "Copied ISO/UFT post to your clipboard.",
    );
  };

  const handlePostCopyError = () => {
    setPostError("Unable to copy the post. Please try again.");
  };

  const handleEnablePublicShare = () => enableShare();

  const handleRevokePublicShare = () => revokeShare();

  const handleRefreshPublicShare = async () => {
    if (!publicShareId) {
      return;
    }
    await refreshShare();
  };

  const handleOpenVisualEditor = () => {
    if (!ownerUid || processing || disabled) {
      return;
    }
    setVisualReport(null);
    setVisualEditorSession((current) => current + 1);
    setIsVisualEditorOpen(true);
  };

  const handleVisualSaved = (result) => {
    setVisualReport(result);
    setReport(result);
    setIssues(result.issues ?? []);
  };

  const summaryText = report ? combineSummary(report) : null;
  const actionsDisabled = !ownerUid || disabled || processing;

  return (
    <section id="bulk-import" className="collection-bulk" aria-label="Bulk update tools">
      <div className="collection-bulk__header">
        <h2>Bulk update your collection</h2>
        <p>
          Sync your Stormlight Lost Tales / Story Deck card collection with a CSV. Pins are not
          included and will not be changed by import. Each row must include a quantity (the new
          total for that SKU, not an increment). Use 0 to remove that card SKU from your Story Deck
          collection. Optional column <code>tradeQuantity</code> (aliases: trade_quantity, for
          trade) sets for-trade counts: blank leaves the current setting, <code>0</code> means not
          for trade, <code>auto</code> resets to automatic, and a positive integer sets an exact
          offer (cannot exceed owned quantity).
        </p>
        <p>
          Downloads: empty template (all 0s), full-set template (all 1s), or Story Deck quantities
          (current) for editing and re-upload. Pins are left out of these files.
        </p>
      </div>

      {!ownerUid ? (
        <p className="collection-bulk__hint">Sign in to download a CSV or upload updates.</p>
      ) : null}

      <div className="collection-bulk__panel">
        <h3 className="collection-bulk__panel-title">CSV import</h3>
        <p className="collection-bulk__panel-description">
          Best for large updates from a spreadsheet. Quantity in the file is the new total per SKU.
        </p>
        <div className="collection-bulk__actions">
          {CSV_DOWNLOADS.map((download) => (
            <button
              key={download.mode}
              type="button"
              className="collection-bulk__button"
              onClick={() => handleDownloadCsv(download.mode, download.filename)}
              disabled={actionsDisabled}
            >
              {download.label}
            </button>
          ))}
          <button
            type="button"
            className="collection-bulk__button"
            onClick={handleOpenPostModal}
            disabled={actionsDisabled}
          >
            Copy ISO/UFT post
          </button>
          <label className={`collection-bulk__upload ${processing ? "is-uploading" : ""}`}>
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileChange}
              disabled={actionsDisabled}
            />
            <span>{processing ? "Uploading…" : "Upload filled template"}</span>
          </label>
        </div>
      </div>

      <AiPhotoImportPanel
        ownerUid={ownerUid}
        existingEntries={existingEntries}
        disabled={disabled || processing}
      />

      <div className="collection-bulk__panel collection-bulk__panel--visual">
        <h3 className="collection-bulk__panel-title">Visual editor</h3>
        <p className="collection-bulk__panel-description">
          Your current collection quantities are prefilled when you open the editor.
        </p>
        <div className="collection-bulk__actions">
          <button
            type="button"
            className="collection-bulk__button collection-bulk__button--visual"
            onClick={handleOpenVisualEditor}
            disabled={actionsDisabled}
          >
            Open visual editor
          </button>
        </div>
      </div>

      {lastFileName ? (
        <p className="collection-bulk__filename">Last uploaded file: {lastFileName}</p>
      ) : null}

      {postStatus ? (
        <div className="collection-bulk__post-status" role="status">
          {postStatus}
        </div>
      ) : null}

      {postError ? (
        <div className="collection-bulk__post-status is-error" role="alert">
          {postError}
        </div>
      ) : null}

      {summaryText ? (
        <div className="collection-bulk__report" role="status">
          <strong>{visualReport ? "Visual update complete." : "Bulk update complete."}</strong>{" "}
          {summaryText}
        </div>
      ) : null}

      {issues.length > 0 ? (
        <div className="collection-bulk__issues">
          <strong>Some rows were skipped:</strong>
          <ul>
            {issues.map((issue) => (
              <li key={`${issue.line}-${issue.message}`}>
                {issue.line === "?" ? "Row" : `Line ${issue.line}`}: {issue.message}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {error ? (
        <div className="collection-bulk__error" role="alert">
          {error}
        </div>
      ) : null}

      <IsoUftPostModal
        isOpen={isPostModalOpen}
        onClose={() => setIsPostModalOpen(false)}
        entries={existingEntries}
        onCopied={handlePostCopied}
        onCopyError={handlePostCopyError}
        matchKeep={matchKeep}
        shareId={publicShareId || null}
        shareBusy={shareBusy}
        shareError={shareError}
        onEnablePublicShare={handleEnablePublicShare}
        onRevokePublicShare={handleRevokePublicShare}
        onRefreshPublicShare={handleRefreshPublicShare}
      />
      <CsvTradeQuantityIsoPrompt
        open={Boolean(csvIsoPrompt)}
        conflictCount={csvIsoPrompt?.conflictCount ?? 0}
        onCancel={closeCsvIsoPrompt}
        onSkip={() => runCsvWithIsoResolution("skip")}
        onRemoveIso={() => runCsvWithIsoResolution("remove")}
      />
      <VisualBulkCollectionEditorModal
        isOpen={isVisualEditorOpen}
        onClose={() => setIsVisualEditorOpen(false)}
        ownerUid={ownerUid}
        entries={existingEntries}
        onSaved={handleVisualSaved}
        sessionKey={visualEditorSession}
      />
    </section>
  );
}
