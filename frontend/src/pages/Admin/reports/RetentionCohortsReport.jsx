import { useMemo } from "react";
import { Link } from "react-router-dom";
import { AdminNav } from "../AdminNav";
import { useRetentionCohortsReport } from "./useRetentionCohortsReport";

/**
 * @typedef {{ cohortWeekStart: string; signups: number; weeks: Record<string, { status: string; percent: number | null; returned: number; eligible: number }> }} RetentionCohortRow
 * @typedef {{ activityBasis?: string; cohortWeekTimezone?: string; notTrackedInReport?: Array<{ id: string; label: string }> }} RetentionCohortsMeta
 * @typedef {{ cohorts: RetentionCohortRow[]; meta: RetentionCohortsMeta }} RetentionCohortsPayload
 */

function formatCohortWeekLabel(cohortWeekStart) {
  const date = new Date(`${cohortWeekStart}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) {
    return cohortWeekStart;
  }
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeZone: "UTC" }).format(date);
}

function formatPercentCell(week) {
  if (week?.status !== "complete") {
    return "Pending";
  }
  if (week.percent == null) {
    return "—";
  }
  return `${week.percent}%`;
}

export function RetentionCohortsReport() {
  const { payload, loading, refreshing, error, refresh } = useRetentionCohortsReport(true);

  const cohorts = Array.isArray(payload?.cohorts) ? payload.cohorts : [];
  const meta = payload?.meta ?? {};
  const notTracked = Array.isArray(meta.notTrackedInReport) ? meta.notTrackedInReport : [];
  const dataLimitations = Array.isArray(meta.dataLimitations) ? meta.dataLimitations : [];

  const weekFormatter = useMemo(
    () => ({
      week1: "Week 1 (collection edit)",
      week4: "Week 4 (collection edit)",
      week12: "Week 12 (collection edit)",
    }),
    [],
  );

  return (
    <section className="collection-page admin-retention-report">
      <header className="collection-page__header">
        <AdminNav />
        <Link className="admin-page__back" to="/admin/reports">
          All reports
        </Link>
        <h1>Retention cohorts</h1>
        <p>
          Signup-week cohorts (UTC, Monday start). <strong>Returned</strong> means the account
          changed at least one saved collection item during that week&apos;s window (a Firestore{" "}
          <code>updatedAt</code> on a row). Users who only browse, sign in, or view Matches without
          editing their collection count as <strong>not returned</strong>.
        </p>
      </header>

      {error ? (
        <div className="collection-page__error">
          Failed to load retention cohorts. {error.message ?? "Please try again in a moment."}
        </div>
      ) : null}

      <p className="admin-retention-report__actions">
        <button
          type="button"
          className="admin-retention-report__refresh"
          onClick={() => refresh()}
          disabled={refreshing}
        >
          {refreshing ? "Refreshing…" : "Refresh"}
        </button>
        {meta.returnedDefinition ? (
          <span className="admin-retention-report__meta">{meta.returnedDefinition}</span>
        ) : null}
      </p>

      {dataLimitations.length > 0 ? (
        <aside className="admin-retention-report__limitations" aria-label="Data limitations">
          <h2>How to read these rates</h2>
          <ul>
            {dataLimitations.map((item) => (
              <li key={item.id}>{item.label}</li>
            ))}
          </ul>
        </aside>
      ) : null}

      {notTracked.length > 0 ? (
        <aside
          className="admin-retention-report__not-tracked"
          aria-label="Metrics not tracked in this report"
        >
          <h2>Not tracked yet in this report</h2>
          <ul>
            {notTracked.map((item) => (
              <li key={item.id}>{item.label}</li>
            ))}
          </ul>
          <p>
            PostHog has page views and funnel events, but this app does not expose a server-side
            PostHog query to the admin UI (no personal API key in Cloud Functions).
          </p>
        </aside>
      ) : null}

      {loading ? (
        <p>Loading cohorts…</p>
      ) : cohorts.length === 0 ? (
        <p>No signup cohorts yet.</p>
      ) : (
        <div className="admin-retention-report__table-wrap">
          <table className="admin-retention-report__table">
            <caption className="admin-retention-report__caption">
              Up to the latest {cohorts.length} signup {cohorts.length === 1 ? "week" : "weeks"}.
              Percentages are share of signups with a collection edit in that week only—not site
              visits. Pending cells mean that return window has not finished yet.
            </caption>
            <thead>
              <tr>
                <th scope="col">Signup week (UTC)</th>
                <th scope="col">Signups</th>
                <th scope="col">{weekFormatter.week1}</th>
                <th scope="col">{weekFormatter.week4}</th>
                <th scope="col">{weekFormatter.week12}</th>
              </tr>
            </thead>
            <tbody>
              {cohorts.map((row) => (
                <tr key={row.cohortWeekStart}>
                  <th scope="row">{formatCohortWeekLabel(row.cohortWeekStart)}</th>
                  <td>{row.signups}</td>
                  <td>{formatPercentCell(row.weeks?.week1)}</td>
                  <td>{formatPercentCell(row.weeks?.week4)}</td>
                  <td>{formatPercentCell(row.weeks?.week12)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
