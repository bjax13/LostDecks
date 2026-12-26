import { httpsCallable } from "firebase/functions";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, Navigate, Route, Routes, useLocation, useParams } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import * as firebaseClient from "../../lib/firebase";
import { CollectionSummary, CollectionTable } from "../Collection/collectionPresentation.jsx";
import { buildCollectionSummary, decorateCollectionEntries } from "../Collection/collectionSummary";
import { useUserCollection } from "../Collection/hooks/useUserCollection";
import "../Collection/Collection.css";
import { AdminNav } from "./AdminNav";
import "./Admin.css";
import { ActivationReport } from "./reports/ActivationReport";
import { AdminReportsIndex } from "./reports/AdminReportsIndex";
import { CollectionDepthReport } from "./reports/CollectionDepthReport";
import { DataQualityReport } from "./reports/DataQualityReport";
import { GlobalIsoReport } from "./reports/GlobalIsoReport";
import { GrowthReport } from "./reports/GrowthReport";
import { ImportsReport } from "./reports/ImportsReport";
import { OwnedVsWantedReport } from "./reports/OwnedVsWantedReport";
import { RetentionCohortsReport } from "./reports/RetentionCohortsReport";
import { TradeMatchesReport } from "./reports/TradeMatchesReport";

function useAdminCollectors(enabled, options = {}) {
  const directoryOnly = options.directoryOnly === true;
  const [reloadToken, setReloadToken] = useState(0);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(Boolean(enabled));
  const [error, setError] = useState(null);
  const reload = useCallback(() => setReloadToken((token) => token + 1), []);

  useEffect(() => {
    void reloadToken;
    if (!enabled) {
      setUsers([]);
      setLoading(false);
      setError(null);
      return undefined;
    }

    if (!firebaseClient.functions) {
      setUsers([]);
      setLoading(false);
      setError(new Error("Firebase is not configured, so collector collections cannot be loaded."));
      return undefined;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);
    const callable = httpsCallable(firebaseClient.functions, "listAdminCollectors");
    const payload = directoryOnly ? { directoryOnly: true } : {};
    callable(payload)
      .then((result) => {
        if (cancelled) {
          return;
        }
        const data = /** @type {{ users?: unknown }} */ (result?.data ?? {});
        const nextUsers = Array.isArray(data.users) ? data.users : [];
        setUsers(nextUsers);
        setLoading(false);
      })
      .catch((err) => {
        if (cancelled) {
          return;
        }
        console.error("Failed to load admin collector list", err);
        setError(err instanceof Error ? err : new Error("Failed to load collectors."));
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [enabled, directoryOnly, reloadToken]);

  return { users, loading, error, reload };
}

function formatCollectorStats(user) {
  const distinctItems = Number.isFinite(user.distinctItems) ? user.distinctItems : 0;
  const totalQuantity = Number.isFinite(user.totalQuantity) ? user.totalQuantity : 0;
  const dunCount = Number.isFinite(user.dunCount) ? user.dunCount : 0;
  const foilCount = Number.isFinite(user.foilCount) ? user.foilCount : 0;
  return `${distinctItems} owned · ${totalQuantity} copies · ${dunCount} dun · ${foilCount} foil`;
}

function AdminGate({ children }) {
  const { user, loading, isAdmin, adminLoading } = useAuth();
  const location = useLocation();

  if (loading || (user && adminLoading)) {
    return (
      <section className="collection-page">
        <p>Checking access…</p>
      </section>
    );
  }

  if (!user) {
    return <Navigate to="/auth/login" replace state={{ from: location }} />;
  }

  if (!isAdmin) {
    return (
      <section className="collection-page">
        <h1>Admin</h1>
        <p>You are not authorized to view collector collections.</p>
      </section>
    );
  }

  return children;
}

function AdminDirectory() {
  const { users, loading, error } = useAdminCollectors(true);

  return (
    <section className="collection-page">
      <header className="collection-page__header">
        <AdminNav />
        <h1>Admin</h1>
        <p>Every collector’s saved collection. Opening a person is read-only.</p>
      </header>
      {error ? (
        <div className="collection-page__error">
          Failed to load collectors. {error.message ?? "Please try again in a moment."}
        </div>
      ) : null}
      {loading ? (
        <p>Loading collectors…</p>
      ) : users.length === 0 && !error ? (
        <p>No collectors yet.</p>
      ) : (
        <ul className="admin-directory" aria-label="Collectors">
          {users.map((collector) => (
            <li key={collector.uid}>
              <Link to={`/admin/${encodeURIComponent(collector.uid)}`}>
                <span className="admin-directory__name">
                  {collector.displayName || collector.email || collector.uid}
                </span>
                <span className="admin-directory__email">{collector.email || "No email"}</span>
                <span className="admin-directory__stats">{formatCollectorStats(collector)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function AdminUserCollection({ uid }) {
  const { users, loading: directoryLoading } = useAdminCollectors(true);
  const { entries, status, error } = useUserCollection(uid);
  const loading = status === "loading";
  const collector = users.find((user) => user.uid === uid) ?? null;
  const dateFormatter = useMemo(
    () => new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }),
    [],
  );
  const decoratedEntries = useMemo(
    () => decorateCollectionEntries(entries, dateFormatter),
    [entries, dateFormatter],
  );
  const summary = useMemo(() => buildCollectionSummary(decoratedEntries), [decoratedEntries]);
  const title = collector?.displayName || (directoryLoading ? "Loading collector…" : "Collector");

  return (
    <section className="collection-page">
      <header className="collection-page__header">
        <AdminNav />
        <Link className="admin-page__back" to="/admin">
          All collectors
        </Link>
        <h1>{title}</h1>
        <p className="admin-page__note">
          {collector?.email || (directoryLoading ? "Loading profile…" : uid)}
        </p>
        <p className="admin-page__note">Read-only. This collection cannot be edited here.</p>
      </header>

      {error ? (
        <div className="collection-page__error">
          Failed to load this collection. {error.message ?? "Please try again in a moment."}
        </div>
      ) : null}

      {loading ? (
        <div className="collection-page__loading">
          <div className="collection-page__loading-spinner" aria-hidden="true" />
          <p>Fetching collectibles…</p>
        </div>
      ) : decoratedEntries.length === 0 ? (
        <div className="collection-page__empty">
          <strong>No collectibles saved for this collector</strong>
        </div>
      ) : (
        <>
          <CollectionSummary summary={summary} />
          <CollectionTable entries={decoratedEntries} readOnly />
        </>
      )}
    </section>
  );
}

function AdminUserCollectionRoute() {
  const { uid } = useParams();
  if (!uid || uid === "reports") {
    return <Navigate to="/admin" replace />;
  }
  return <AdminUserCollection uid={uid} />;
}

function GlobalIsoReportRoute() {
  const { users, loading, error } = useAdminCollectors(true);
  return <GlobalIsoReport collectors={users} collectorsLoading={loading} collectorsError={error} />;
}

function CollectionDepthReportRoute() {
  const { users, loading, error, reload } = useAdminCollectors(true, { directoryOnly: true });
  return (
    <CollectionDepthReport
      collectors={users}
      collectorsLoading={loading}
      collectorsError={error}
      reloadCollectors={reload}
    />
  );
}

function TradeMatchesReportRoute() {
  const { users, loading, error } = useAdminCollectors(true);
  return (
    <TradeMatchesReport collectors={users} collectorsLoading={loading} collectorsError={error} />
  );
}

function DataQualityReportRoute() {
  const { users, loading, error } = useAdminCollectors(true);
  return (
    <DataQualityReport collectors={users} collectorsLoading={loading} collectorsError={error} />
  );
}

function AdminRoutes() {
  return (
    <Routes>
      <Route index element={<AdminDirectory />} />
      <Route path="reports" element={<AdminReportsIndex />} />
      <Route path="reports/iso" element={<GlobalIsoReportRoute />} />
      <Route path="reports/retention-cohorts" element={<RetentionCohortsReport />} />
      <Route path="reports/collection-depth" element={<CollectionDepthReportRoute />} />
      <Route path="reports/owned-vs-wanted" element={<OwnedVsWantedReport />} />
      <Route path="reports/growth" element={<GrowthReport />} />
      <Route path="reports/trade-matches" element={<TradeMatchesReportRoute />} />
      <Route path="reports/activation" element={<ActivationReport />} />
      <Route path="reports/data-quality" element={<DataQualityReportRoute />} />
      <Route path="reports/imports" element={<ImportsReport />} />
      <Route path=":uid" element={<AdminUserCollectionRoute />} />
    </Routes>
  );
}

export default function AdminPage() {
  return (
    <AdminGate>
      <AdminRoutes />
    </AdminGate>
  );
}
