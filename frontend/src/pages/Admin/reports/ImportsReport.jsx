import { Link } from "react-router-dom";
import { AdminNav } from "../AdminNav";
import { useImportsReport } from "./useImportsReport";

function formatMetricLabel(key) {
  return key.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase());
}

function formatPercent(value) {
  if (value == null || !Number.isFinite(value)) {
    return "—";
  }
  return `${value.toFixed(1)}%`;
}

function formatOptionalNumber(value) {
  if (value == null || !Number.isFinite(value)) {
    return "Not tracked yet";
  }
  return String(value);
}

function formatUsageAggregate(value, truncated) {
  if (value == null || !Number.isFinite(value)) {
    return truncated ? "Omitted (truncated sample)" : "Not tracked yet";
  }
  return String(value);
}

function NotTrackedList({ items }) {
  if (!items?.length) {
    return null;
  }
  return (
    <ul className="admin-imports-report__not-tracked">
      {items.map((item) => (
        <li key={item}>
          <strong>{formatMetricLabel(item)}</strong>
          <span> — not tracked yet</span>
        </li>
      ))}
    </ul>
  );
}

export function ImportsReport() {
  const { report, loading, refreshing, error, refresh } = useImportsReport(true);

  return (
    <section className="collection-page admin-imports-report">
      <header className="collection-page__header">
        <AdminNav />
        <Link className="admin-page__back" to="/admin/reports">
          All reports
        </Link>
        <h1>Imports</h1>
        <p>
          Bulk CSV imports and AI photo import usage. Counts come from Firestore where available;
          PostHog-only metrics are listed as not tracked yet.
        </p>
      </header>

      <div className="admin-imports-report__actions">
        <button type="button" onClick={refresh} disabled={loading || refreshing}>
          {refreshing ? "Refreshing…" : "Refresh"}
        </button>
      </div>

      {error ? (
        <p className="admin-imports-report__error" role="alert">
          Failed to load imports report. {error.message ?? "Please try again."}
        </p>
      ) : null}

      {loading ? <p>Loading import metrics…</p> : null}

      {!loading && report ? (
        <>
          <p className="admin-imports-report__meta" aria-live="polite">
            UTC day {report.period.utcDay} · month {report.period.utcMonth}
          </p>

          <section className="admin-imports-report__panel" aria-labelledby="csv-heading">
            <h2 id="csv-heading">CSV bulk import</h2>
            <p>
              Server-side import history is not stored in Firestore. Client analytics fire{" "}
              <code>{report.csvBulkImport.analyticsEvent ?? "bulk_import_applied"}</code> in PostHog
              after a successful apply.
            </p>
            <NotTrackedList items={report.csvBulkImport.notTrackedYet} />
          </section>

          <section className="admin-imports-report__panel" aria-labelledby="ai-heading">
            <h2 id="ai-heading">AI photo import</h2>
            <p>
              Caps from <code>config/aiPhotoImport</code> (
              {report.aiPhotoImport.configSource === "firestore" ? "loaded" : "defaults"}) ·
              per-user daily {report.aiPhotoImport.caps.perUserDailyCap} · per-user monthly{" "}
              {report.aiPhotoImport.caps.perUserMonthlyCap} · global daily{" "}
              {report.aiPhotoImport.caps.globalDailyCap}
            </p>
            {report.aiPhotoImport.notTrackedYetNote ? (
              <p className="admin-imports-report__note">{report.aiPhotoImport.notTrackedYetNote}</p>
            ) : null}

            <div className="admin-imports-report__stat-grid">
              <div className="admin-imports-report__stat">
                <span className="admin-imports-report__stat-label">
                  Photos analyzed today (global)
                </span>
                <strong>
                  {report.aiPhotoImport.globalToday.photosUsed} /{" "}
                  {report.aiPhotoImport.globalToday.dailyCap}
                </strong>
                <span>
                  {formatPercent(report.aiPhotoImport.globalToday.utilizationPercent)} of cap
                </span>
              </div>
              <div className="admin-imports-report__stat">
                <span className="admin-imports-report__stat-label">Users active today</span>
                <strong>
                  {formatUsageAggregate(
                    report.aiPhotoImport.usageUsers.activeToday,
                    report.aiPhotoImport.usageUsers.truncated,
                  )}
                </strong>
              </div>
              <div className="admin-imports-report__stat">
                <span className="admin-imports-report__stat-label">Users active this month</span>
                <strong>
                  {formatUsageAggregate(
                    report.aiPhotoImport.usageUsers.activeThisMonth,
                    report.aiPhotoImport.usageUsers.truncated,
                  )}
                </strong>
              </div>
              <div className="admin-imports-report__stat">
                <span className="admin-imports-report__stat-label">Photos this month (sum)</span>
                <strong>
                  {formatOptionalNumber(report.aiPhotoImport.usageUsers.photosThisMonthSum)}
                </strong>
                {report.aiPhotoImport.usageUsers.photosThisMonthSumNote ? (
                  <span>{report.aiPhotoImport.usageUsers.photosThisMonthSumNote}</span>
                ) : null}
              </div>
            </div>

            <NotTrackedList items={report.aiPhotoImport.notTrackedYet} />

            {report.aiPhotoImport.usageUsers.truncated ? (
              <p className="admin-imports-report__note" role="status">
                Usage loaded {report.aiPhotoImport.usageUsers.fetched} of{" "}
                {report.aiPhotoImport.usageUsers.totalWithUsageDocs} documents (limit{" "}
                {report.aiPhotoImport.usageUsers.fetchLimit}).
              </p>
            ) : null}

            {report.aiPhotoImport.topUsers.length > 0 ? (
              <div className="admin-imports-report__table-wrap">
                <table className="admin-imports-report__table">
                  <thead>
                    <tr>
                      <th scope="col">User</th>
                      <th scope="col">Today</th>
                      <th scope="col">This month</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.aiPhotoImport.topUsers.map((row) => (
                      <tr key={row.uid}>
                        <td>
                          <code>{row.uid}</code>
                        </td>
                        <td>
                          {row.dailyCount} / {row.dailyCap}
                        </td>
                        <td>
                          {row.monthlyCount} / {row.monthlyCap}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : report.aiPhotoImport.usageUsers.truncated ? (
              <p>Per-user breakdown omitted because usage data fetch was truncated.</p>
            ) : (
              <p>No AI photo usage recorded for the current period.</p>
            )}
          </section>
        </>
      ) : null}
    </section>
  );
}
