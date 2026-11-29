import { Link } from "react-router-dom";
import { AdminNav } from "../AdminNav";
import { formatActivationRate, formatDurationMs } from "./aggregateActivationReport";
import { useActivationReport } from "./useActivationReport";

export function ActivationReport() {
  const {
    weeklyRows,
    timeToFirstItem,
    accountsMissingSignup,
    loading,
    refreshing,
    error,
    refresh,
  } = useActivationReport(true);

  const busy = loading || refreshing;

  return (
    <section className="collection-page admin-activation-report">
      <header className="collection-page__header">
        <AdminNav />
        <Link className="admin-page__back" to="/admin/reports">
          ← All reports
        </Link>
        <h1>Activation</h1>
        <p>
          Share of new accounts (by signup week, UTC) that added at least one collection item, and
          how long signup-to-first-item took among those who activated.
        </p>
      </header>

      <div className="admin-iso-report__filter admin-iso-report__filter--actions">
        <button type="button" disabled={busy} onClick={() => void refresh()}>
          {refreshing ? "Refreshing…" : "Refresh"}
        </button>
      </div>

      {error ? (
        <div className="collection-page__error" role="alert">
          Failed to load activation report. {error.message ?? "Please try again."}
        </div>
      ) : null}

      {loading ? <p>Loading activation report…</p> : null}

      {!loading && !error ? (
        <>
          <p className="admin-activation-report__footnote" role="note">
            First-item time uses the earliest collection <code>updatedAt</code> among owned rows
            (quantity &gt; 0 or ISO/UFT). Edits after the first add can move that timestamp.
            Firestore never stored a dedicated <code>createdAt</code> on collection entries.
          </p>

          {accountsMissingSignup > 0 ? (
            <p className="admin-iso-report__sync-notice" role="status">
              {accountsMissingSignup} account
              {accountsMissingSignup === 1 ? "" : "s"} missing Auth signup time — excluded from
              weekly signup buckets.
            </p>
          ) : null}

          <section aria-labelledby="activation-timing-heading">
            <h2 id="activation-timing-heading">Signup to first item (activated accounts)</h2>
            <p>
              Median: <strong>{formatDurationMs(timeToFirstItem.medianMs)}</strong>
              {timeToFirstItem.sampleSize > 0
                ? ` (${timeToFirstItem.sampleSize} account${timeToFirstItem.sampleSize === 1 ? "" : "s"})`
                : null}
            </p>
            {timeToFirstItem.sampleSize === 0 ? (
              <p>No activated accounts yet.</p>
            ) : (
              <div className="admin-iso-report__table-wrap">
                <table className="admin-iso-report__table">
                  <caption className="admin-activation-report__sr-caption">
                    Time from signup to first collection item
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Window</th>
                      <th scope="col">Accounts</th>
                    </tr>
                  </thead>
                  <tbody>
                    {timeToFirstItem.buckets.map((bucket) => (
                      <tr key={bucket.id}>
                        <td>{bucket.label}</td>
                        <td>{bucket.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section aria-labelledby="activation-weekly-heading">
            <h2 id="activation-weekly-heading">Activation by signup week</h2>
            {weeklyRows.length === 0 ? (
              <p>No accounts with signup timestamps yet.</p>
            ) : (
              <div className="admin-iso-report__table-wrap">
                <table className="admin-iso-report__table">
                  <caption className="admin-activation-report__sr-caption">
                    Weekly activation rate
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Week starting (UTC)</th>
                      <th scope="col">New accounts</th>
                      <th scope="col">Activated</th>
                      <th scope="col">Activation rate</th>
                    </tr>
                  </thead>
                  <tbody>
                    {weeklyRows.map((row) => (
                      <tr key={row.weekStartMs}>
                        <td>{row.label}</td>
                        <td>{row.signups}</td>
                        <td>{row.activated}</td>
                        <td>{formatActivationRate(row.activationRate)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      ) : null}
    </section>
  );
}
