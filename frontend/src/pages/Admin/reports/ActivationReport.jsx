import { Link } from "react-router-dom";
import { AdminNav } from "../AdminNav";
import { formatActivationRate, formatDurationMs } from "./aggregateActivationReport";
import { useActivationReport } from "./useActivationReport";

export function ActivationReport() {
  const {
    weeklyRows,
    timeToEarliestCurrentItem,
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
        <h1>Activation (current collection)</h1>
        <p>
          Share of new accounts (by signup week, UTC) that <strong>currently</strong> have at least
          one collection item, and how long signup took until their earliest{" "}
          <strong>current</strong> item among accounts with items now.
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
            Counts use a one-time Firestore snapshot. Collection rows are hard-deleted when removed
            or decremented to zero, so someone who added items and later cleared their collection
            appears as never having an item. Timing uses the earliest qualifying{" "}
            <code>updatedAt</code> among rows they still own (quantity &gt; 0 or ISO/UFT); later
            edits can change that timestamp. There is no durable first-add event in Firestore.
          </p>

          {accountsMissingSignup > 0 ? (
            <p className="admin-iso-report__sync-notice" role="status">
              {accountsMissingSignup} account
              {accountsMissingSignup === 1 ? "" : "s"} missing Auth signup time — excluded from
              weekly signup buckets.
            </p>
          ) : null}

          <section aria-labelledby="activation-timing-heading">
            <h2 id="activation-timing-heading">Signup to earliest current item</h2>
            <p>
              Median: <strong>{formatDurationMs(timeToEarliestCurrentItem.medianMs)}</strong>
              {timeToEarliestCurrentItem.sampleSize > 0
                ? ` (${timeToEarliestCurrentItem.sampleSize} account${timeToEarliestCurrentItem.sampleSize === 1 ? "" : "s"} with items now)`
                : null}
            </p>
            {timeToEarliestCurrentItem.sampleSize === 0 ? (
              <p>No accounts with a current collection item yet.</p>
            ) : (
              <div className="admin-iso-report__table-wrap">
                <table className="admin-iso-report__table">
                  <caption className="admin-activation-report__sr-caption">
                    Time from signup to earliest current collection item
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Window</th>
                      <th scope="col">Accounts</th>
                    </tr>
                  </thead>
                  <tbody>
                    {timeToEarliestCurrentItem.buckets.map((bucket) => (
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
            <h2 id="activation-weekly-heading">Current items by signup week</h2>
            {weeklyRows.length === 0 ? (
              <p>No accounts with signup timestamps yet.</p>
            ) : (
              <div className="admin-iso-report__table-wrap">
                <table className="admin-iso-report__table">
                  <caption className="admin-activation-report__sr-caption">
                    Weekly share with at least one current collection item
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Week starting (UTC)</th>
                      <th scope="col">New accounts</th>
                      <th scope="col">With ≥1 item now</th>
                      <th scope="col">Share</th>
                    </tr>
                  </thead>
                  <tbody>
                    {weeklyRows.map((row) => (
                      <tr key={row.weekStartMs}>
                        <td>{row.label}</td>
                        <td>{row.signups}</td>
                        <td>{row.withCurrentItem}</td>
                        <td>{formatActivationRate(row.currentItemShare)}</td>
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
