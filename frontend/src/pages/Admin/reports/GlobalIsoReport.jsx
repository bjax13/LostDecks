import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AdminNav } from "../AdminNav";
import { useGlobalIsoReport } from "./useGlobalIsoReport";

/**
 * @param {object} props
 * @param {Array<{ uid: string; displayName?: string; email?: string }>} props.collectors
 * @param {boolean} props.collectorsLoading
 * @param {Error | null} [props.collectorsError]
 */
export function GlobalIsoReport({ collectors, collectorsLoading, collectorsError = null }) {
  const {
    rows,
    excludedUids,
    loading,
    refreshing,
    isoError,
    configSyncError,
    configBusy,
    refresh,
    displayNameForSku,
    filterAndSortRows,
    excludeAccount,
    unexcludeAccount,
  } = useGlobalIsoReport(true, collectors);

  const [search, setSearch] = useState("");
  const [minCount, setMinCount] = useState("");
  const [sortKey, setSortKey] = useState("count");
  const [sortDirection, setSortDirection] = useState("desc");

  const parsedMinCount = minCount === "" ? 0 : Number.parseInt(minCount, 10);

  const visibleRows = useMemo(
    () =>
      filterAndSortRows(
        { search, minCount: Number.isFinite(parsedMinCount) ? parsedMinCount : 0 },
        { key: sortKey, direction: sortDirection },
      ),
    [filterAndSortRows, search, parsedMinCount, sortKey, sortDirection],
  );

  const excludedCollectors = useMemo(() => {
    const byUid = new Map(collectors.map((collector) => [collector.uid, collector]));
    return excludedUids.map((uid) => {
      const collector = byUid.get(uid);
      const displayName =
        (typeof collector?.displayName === "string" && collector.displayName.trim()) || uid;
      return { uid, displayName };
    });
  }, [collectors, excludedUids]);

  const reportLoading = loading || collectorsLoading;

  return (
    <section className="collection-page admin-iso-report">
      <header className="collection-page__header">
        <AdminNav />
        <Link className="admin-page__back" to="/admin/reports">
          All reports
        </Link>
        <h1>Global In Search Of (ISO)</h1>
        <p>
          Every SKU explicitly marked ISO in a collector&apos;s collection. Excluded accounts are
          omitted from counts and lists below.
        </p>
      </header>

      {isoError ? (
        <div className="collection-page__error">
          Failed to load ISO report. {isoError.message ?? "Please try again in a moment."}
        </div>
      ) : null}
      {configSyncError ? (
        <p className="admin-iso-report__sync-notice" role="alert">
          Exclusion list may be out of sync across admins (
          {configSyncError.message ?? "could not load settings"}). Showing the last loaded data.
        </p>
      ) : null}
      {collectorsError ? (
        <p className="admin-iso-report__collector-notice" role="status">
          Collector names may be incomplete — could not load the directory (
          {collectorsError.message ?? "please try again"}).
        </p>
      ) : null}

      <div className="admin-iso-report__filters">
        <label className="admin-iso-report__filter">
          <span>Search item or SKU</span>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="e.g. Elsecaller or LT24-ELS"
          />
        </label>
        <label className="admin-iso-report__filter">
          <span>Minimum accounts</span>
          <input
            type="number"
            min={0}
            value={minCount}
            onChange={(event) => setMinCount(event.target.value)}
            placeholder="0"
          />
        </label>
        <label className="admin-iso-report__filter">
          <span>Sort by</span>
          <select value={sortKey} onChange={(event) => setSortKey(event.target.value)}>
            <option value="count">Account count</option>
            <option value="name">Item name</option>
            <option value="skuId">SKU id</option>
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
          <button type="button" disabled={loading || refreshing} onClick={() => refresh()}>
            {refreshing ? "Refreshing…" : "Refresh data"}
          </button>
        </div>
      </div>

      {reportLoading ? <p>Loading ISO data…</p> : null}

      {!reportLoading && !isoError ? (
        <p className="admin-iso-report__summary" aria-live="polite">
          {visibleRows.length} SKU{visibleRows.length === 1 ? "" : "s"} · {rows.length} total before
          filters
        </p>
      ) : null}

      {!reportLoading && !isoError && visibleRows.length === 0 ? (
        <p>No ISO items match the current filters.</p>
      ) : null}

      {!reportLoading && !isoError && visibleRows.length > 0 ? (
        <div className="admin-iso-report__table-wrap">
          <table className="admin-iso-report__table">
            <thead>
              <tr>
                <th scope="col">Item</th>
                <th scope="col">SKU</th>
                <th scope="col">Accounts</th>
                <th scope="col">Who</th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.map((row) => (
                <tr key={row.skuId}>
                  <td>{displayNameForSku(row.skuId)}</td>
                  <td>
                    <code>{row.skuId}</code>
                  </td>
                  <td>{row.count}</td>
                  <td>
                    <ul className="admin-iso-report__accounts">
                      {row.accounts.map((account) => (
                        <li key={account.uid}>
                          <span>{account.displayName}</span>
                          <button
                            type="button"
                            className="admin-iso-report__exclude-btn"
                            disabled={configBusy}
                            onClick={() => excludeAccount(account.uid)}
                          >
                            Exclude account
                          </button>
                        </li>
                      ))}
                    </ul>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      <section className="admin-iso-report__excluded" aria-labelledby="excluded-heading">
        <h2 id="excluded-heading">Excluded from this report</h2>
        {excludedCollectors.length === 0 ? (
          <p>No accounts are excluded.</p>
        ) : (
          <ul className="admin-iso-report__excluded-list">
            {excludedCollectors.map((collector) => (
              <li key={collector.uid}>
                <span>{collector.displayName}</span>
                <button
                  type="button"
                  disabled={configBusy}
                  onClick={() => unexcludeAccount(collector.uid)}
                >
                  Include again
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </section>
  );
}
