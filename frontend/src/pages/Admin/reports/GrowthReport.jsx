import { Link } from "react-router-dom";
import { AdminNav } from "../AdminNav";
import { useGrowthReport } from "./useGrowthReport";

export function GrowthReport() {
  const { report, loading, refreshing, error, refresh } = useGrowthReport(true);

  const fetchedLabel =
    typeof report.referenceMs === "number"
      ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(
          new Date(report.referenceMs),
        )
      : null;

  return (
    <section className="collection-page admin-growth-report">
      <header className="collection-page__header">
        <AdminNav />
        <Link className="admin-page__back" to="/admin/reports">
          All reports
        </Link>
        <h1>Growth</h1>
        <p>
          New Firebase Auth accounts per UTC week (last 12 weeks) and how many accounts were active
          recently.
        </p>
        <p className="admin-page__note">
          <strong>Active account</strong> means the account&apos;s last activity timestamp is within
          the window. Activity is the <em>later</em> of Firebase Auth <code>lastSignInTime</code>{" "}
          and that user&apos;s most recent Firestore collection <code>updatedAt</code>. Signup week
          uses Auth <code>creationTime</code>. Page views and other product analytics are{" "}
          <strong>not tracked yet</strong> in this report.
        </p>
      </header>

      {error ? (
        <div className="collection-page__error">
          Failed to load growth report. {error.message ?? "Please try again in a moment."}
        </div>
      ) : null}

      <div className="admin-growth-report__toolbar">
        <button
          type="button"
          className="admin-growth-report__refresh"
          onClick={() => refresh()}
          disabled={loading || refreshing}
        >
          {refreshing ? "Refreshing…" : "Refresh"}
        </button>
        {fetchedLabel ? (
          <span className="admin-page__note">Snapshot as of {fetchedLabel}</span>
        ) : null}
      </div>

      {loading ? <p>Loading growth metrics…</p> : null}

      {!loading && !error ? (
        <>
          <h2 className="admin-growth-report__summary-heading">At a glance</h2>
          <div className="admin-growth-report__summary">
            <div className="admin-growth-report__stat">
              <span className="admin-growth-report__stat-value">{report.active7Day}</span>
              <span className="admin-growth-report__stat-label">Active (7 days)</span>
            </div>
            <div className="admin-growth-report__stat">
              <span className="admin-growth-report__stat-value">{report.active30Day}</span>
              <span className="admin-growth-report__stat-label">Active (30 days)</span>
            </div>
            <div className="admin-growth-report__stat">
              <span className="admin-growth-report__stat-value">{report.totalAccounts}</span>
              <span className="admin-growth-report__stat-label">Auth accounts (total)</span>
            </div>
            <div className="admin-growth-report__stat">
              <span className="admin-growth-report__stat-value">{report.accountsWithSignup}</span>
              <span className="admin-growth-report__stat-label">With signup timestamp</span>
            </div>
          </div>

          <p className="admin-page__note">
            Weeks start Monday 00:00 UTC. Accounts missing Auth timestamps are omitted from signup
            buckets and active counts.
          </p>

          <div className="admin-iso-report__table-wrap">
            <table className="admin-iso-report__table" aria-label="New signups per week">
              <thead>
                <tr>
                  <th scope="col">Week starting (UTC)</th>
                  <th scope="col">New signups</th>
                </tr>
              </thead>
              <tbody>
                {report.weeklySignups.map((week) => (
                  <tr key={week.weekStartMs}>
                    <td>{week.label}</td>
                    <td>{week.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : null}
    </section>
  );
}
