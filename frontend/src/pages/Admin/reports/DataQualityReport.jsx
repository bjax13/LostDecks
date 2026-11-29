import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AdminNav } from "../AdminNav";
import { DATA_QUALITY_REASON, dataQualityReasonLabel } from "./aggregateDataQualityReport";
import { useDataQualityReport } from "./useDataQualityReport";

/**
 * @param {object} props
 * @param {Array<{ uid: string; displayName?: string; email?: string }>} props.collectors
 * @param {boolean} props.collectorsLoading
 * @param {Error | null} [props.collectorsError]
 */
export function DataQualityReport({ collectors, collectorsLoading, collectorsError = null }) {
  const {
    totalMismatchCount,
    countsByReason,
    failedImportsTracked,
    entriesScanned,
    loading,
    refreshing,
    loadError,
    refresh,
    filterIssues,
  } = useDataQualityReport(true, collectors);

  const [search, setSearch] = useState("");
  const [reasonFilter, setReasonFilter] = useState("");

  const { rows, totalFiltered, truncated } = useMemo(
    () => filterIssues({ search, reason: reasonFilter }),
    [filterIssues, search, reasonFilter],
  );

  const reportLoading = loading || collectorsLoading;

  return (
    <section className="collection-page admin-iso-report admin-dq-report">
      <header className="collection-page__header">
        <AdminNav />
        <Link className="admin-page__back" to="/admin/reports">
          All reports
        </Link>
        <h1>Errors &amp; data quality</h1>
        <p>
          Catalog mismatches in saved collection entries. Scan is one-shot per load or refresh (no
          live listener).
        </p>
      </header>

      {loadError ? (
        <div className="collection-page__error">
          Failed to load collection data. {loadError.message ?? "Please try again in a moment."}
        </div>
      ) : null}
      {collectorsError ? (
        <p className="admin-iso-report__collector-notice" role="status">
          Collector names may be incomplete — could not load the directory (
          {collectorsError.message ?? "please try again"}).
        </p>
      ) : null}

      <section className="admin-dq-report__metrics" aria-labelledby="dq-metrics-heading">
        <h2 id="dq-metrics-heading">Summary</h2>
        <dl className="admin-dq-report__metric-grid">
          <div>
            <dt>Entries scanned</dt>
            <dd>{reportLoading ? "…" : entriesScanned}</dd>
          </div>
          <div>
            <dt>Catalog mismatches</dt>
            <dd>{reportLoading ? "…" : totalMismatchCount}</dd>
          </div>
          <div>
            <dt>{dataQualityReasonLabel(DATA_QUALITY_REASON.UNKNOWN_SKU)}</dt>
            <dd>{reportLoading ? "…" : (countsByReason[DATA_QUALITY_REASON.UNKNOWN_SKU] ?? 0)}</dd>
          </div>
          <div>
            <dt>{dataQualityReasonLabel(DATA_QUALITY_REASON.INVALID_FINISH)}</dt>
            <dd>
              {reportLoading ? "…" : (countsByReason[DATA_QUALITY_REASON.INVALID_FINISH] ?? 0)}
            </dd>
          </div>
          <div>
            <dt>{dataQualityReasonLabel(DATA_QUALITY_REASON.UNRESOLVABLE)}</dt>
            <dd>{reportLoading ? "…" : (countsByReason[DATA_QUALITY_REASON.UNRESOLVABLE] ?? 0)}</dd>
          </div>
          <div>
            <dt>Failed imports (persisted)</dt>
            <dd>
              {failedImportsTracked ? (
                "—"
              ) : (
                <span className="admin-dq-report__not-tracked">Not tracked yet</span>
              )}
            </dd>
          </div>
        </dl>
        {!failedImportsTracked ? (
          <p className="admin-dq-report__not-tracked-note">
            Bulk and AI photo import failures are not stored in Firestore today, so this report
            cannot list historical import failures.
          </p>
        ) : null}
      </section>

      <div className="admin-iso-report__filters">
        <label className="admin-iso-report__filter">
          <span>Search account or entry</span>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="uid, doc id, detail"
          />
        </label>
        <label className="admin-iso-report__filter">
          <span>Reason</span>
          <select value={reasonFilter} onChange={(event) => setReasonFilter(event.target.value)}>
            <option value="">All mismatch types</option>
            <option value={DATA_QUALITY_REASON.UNKNOWN_SKU}>
              {dataQualityReasonLabel(DATA_QUALITY_REASON.UNKNOWN_SKU)}
            </option>
            <option value={DATA_QUALITY_REASON.INVALID_FINISH}>
              {dataQualityReasonLabel(DATA_QUALITY_REASON.INVALID_FINISH)}
            </option>
            <option value={DATA_QUALITY_REASON.UNRESOLVABLE}>
              {dataQualityReasonLabel(DATA_QUALITY_REASON.UNRESOLVABLE)}
            </option>
          </select>
        </label>
        <div className="admin-iso-report__filter admin-iso-report__filter--actions">
          <span>Data</span>
          <button type="button" disabled={loading || refreshing} onClick={() => refresh()}>
            {refreshing ? "Refreshing…" : "Refresh data"}
          </button>
        </div>
      </div>

      {reportLoading ? <p>Loading collection entries…</p> : null}

      {!reportLoading && !loadError ? (
        <p className="admin-iso-report__summary" aria-live="polite">
          Showing {rows.length} of {totalFiltered} matching issue
          {totalFiltered === 1 ? "" : "s"}
          {truncated ? " (list capped at 500)" : ""}
        </p>
      ) : null}

      {!reportLoading && !loadError && totalFiltered === 0 ? (
        <p>No catalog mismatches found in the scanned entries.</p>
      ) : null}

      {!reportLoading && !loadError && rows.length > 0 ? (
        <div className="admin-iso-report__table-wrap">
          <table className="admin-iso-report__table">
            <thead>
              <tr>
                <th scope="col">Account</th>
                <th scope="col">Entry</th>
                <th scope="col">Reason</th>
                <th scope="col">Detail</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={`${row.entryId}:${row.ownerUid}:${row.reason}`}>
                  <td>
                    {row.ownerUid ? (
                      <Link to={`/admin/${encodeURIComponent(row.ownerUid)}`}>
                        {row.accountLabel}
                      </Link>
                    ) : (
                      row.accountLabel
                    )}
                  </td>
                  <td>
                    <code>{row.entryId || "—"}</code>
                  </td>
                  <td>{row.reasonLabel}</td>
                  <td>{row.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}
