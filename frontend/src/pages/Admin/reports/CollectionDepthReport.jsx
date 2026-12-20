import { useCallback, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AdminNav } from "../AdminNav";
import { useCollectionDepthReport } from "./useCollectionDepthReport";

/**
 * @param {object} props
 * @param {Array<{ uid: string; displayName?: string; email?: string }>} props.collectors
 * @param {boolean} props.collectorsLoading
 * @param {Error | null} [props.collectorsError]
 * @param {() => void} [props.reloadCollectors]
 */
export function CollectionDepthReport({
  collectors,
  collectorsLoading,
  collectorsError = null,
  reloadCollectors,
}) {
  const {
    catalog,
    excludedCount,
    histogram,
    loading,
    refreshing,
    loadError,
    refresh,
    filterAndSortRows,
  } = useCollectionDepthReport(true, collectors);

  const handleRefresh = useCallback(() => {
    reloadCollectors?.();
    return refresh();
  }, [reloadCollectors, refresh]);

  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState("distinct");
  const [sortDirection, setSortDirection] = useState("desc");

  const visibleRows = useMemo(
    () => filterAndSortRows({ search }, { key: sortKey, direction: sortDirection }),
    [filterAndSortRows, search, sortKey, sortDirection],
  );

  const reportLoading = loading || collectorsLoading;
  const maxHistogramCount = histogram.reduce((max, bucket) => Math.max(max, bucket.count), 0);

  return (
    <section className="collection-page admin-iso-report admin-depth-report">
      <header className="collection-page__header">
        <AdminNav />
        <Link className="admin-page__back" to="/admin/reports">
          All reports
        </Link>
        <h1>Collection depth</h1>
        <p>
          How many catalog SKUs each collector owns, as a histogram and per-account breakdown. Uses
          the same account exclusions as the ISO report ({excludedCount} excluded).
        </p>
      </header>

      {loadError ? (
        <div className="collection-page__error">
          Failed to load collection depth. {loadError.message ?? "Please try again in a moment."}
        </div>
      ) : null}
      {collectorsError ? (
        <p className="admin-iso-report__collector-notice" role="status">
          Collector directory may be incomplete — {collectorsError.message ?? "please try again"}.
        </p>
      ) : null}

      <div className="admin-iso-report__filters">
        <label className="admin-iso-report__filter">
          <span>Search account</span>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Name, email, or uid"
          />
        </label>
        <label className="admin-iso-report__filter">
          <span>Sort by</span>
          <select value={sortKey} onChange={(event) => setSortKey(event.target.value)}>
            <option value="distinct">Distinct catalog SKUs</option>
            <option value="catalogPercent">% of catalog</option>
            <option value="cards">Card SKUs owned</option>
            <option value="pins">Pin SKUs owned</option>
            <option value="name">Account name</option>
          </select>
        </label>
        <label className="admin-iso-report__filter">
          <span>Direction</span>
          <select value={sortDirection} onChange={(event) => setSortDirection(event.target.value)}>
            <option value="desc">Descending</option>
            <option value="asc">Ascending</option>
          </select>
        </label>
        <div className="admin-iso-report__filter admin-iso-report__filter--actions">
          <span>Data</span>
          <button type="button" disabled={loading || refreshing} onClick={() => handleRefresh()}>
            {refreshing ? "Refreshing…" : "Refresh data"}
          </button>
        </div>
      </div>

      {reportLoading ? <p>Loading collection depth…</p> : null}

      {!reportLoading && !loadError ? (
        <p className="admin-iso-report__summary" aria-live="polite">
          Catalog totals: {catalog.totalCardSkus} card SKUs · {catalog.totalPinSkus} pin SKUs (
          {catalog.totalCatalogSkus} combined) · {visibleRows.length} account
          {visibleRows.length === 1 ? "" : "s"} shown
        </p>
      ) : null}

      {!reportLoading && !loadError ? (
        <section
          className="admin-depth-report__histogram"
          aria-labelledby="depth-histogram-heading"
        >
          <h2 id="depth-histogram-heading">Distinct catalog SKUs per account</h2>
          <ul className="admin-depth-report__histogram-bars">
            {histogram.map((bucket) => {
              const widthPercent =
                maxHistogramCount > 0 ? Math.round((bucket.count / maxHistogramCount) * 100) : 0;
              return (
                <li key={bucket.label}>
                  <span className="admin-depth-report__bucket-label">{bucket.label}</span>
                  <div
                    className="admin-depth-report__bar-track"
                    aria-hidden={bucket.count === 0}
                    style={{ width: `${Math.max(widthPercent, bucket.count > 0 ? 8 : 0)}%` }}
                  />
                  <span className="admin-depth-report__bucket-count">{bucket.count}</span>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {!reportLoading && !loadError && visibleRows.length === 0 ? (
        <p>No accounts match the current filters.</p>
      ) : null}

      {!reportLoading && !loadError && visibleRows.length > 0 ? (
        <div className="admin-iso-report__table-wrap">
          <table className="admin-iso-report__table">
            <thead>
              <tr>
                <th scope="col">Account</th>
                <th scope="col">Distinct SKUs</th>
                <th scope="col">% catalog</th>
                <th scope="col">Card SKUs</th>
                <th scope="col">Pin SKUs</th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.map((row) => (
                <tr key={row.uid}>
                  <td>
                    <Link to={`/admin/${encodeURIComponent(row.uid)}`}>{row.displayName}</Link>
                    {row.email ? (
                      <span className="admin-depth-report__email">{row.email}</span>
                    ) : null}
                  </td>
                  <td>{row.distinctCatalogSkus}</td>
                  <td>{row.catalogPercent === null ? "—" : `${row.catalogPercent}%`}</td>
                  <td>
                    {row.cardSkusOwned} / {row.cardSkusTotal}
                  </td>
                  <td>
                    {row.pinSkusOwned} / {row.pinSkusTotal}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}
