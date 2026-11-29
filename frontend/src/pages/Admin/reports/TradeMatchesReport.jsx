import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AdminNav } from "../AdminNav";
import {
  ADMIN_TRADE_MATCHES_PAGE_SIZE,
  paginateAdminTradeMatchRows,
} from "./filterAdminTradeMatchPairs";
import { useAdminTradeMatchesReport } from "./useAdminTradeMatchesReport";

function formatPileItems(items, displayNameForSku) {
  if (!Array.isArray(items) || items.length === 0) {
    return <span>—</span>;
  }

  return (
    <ul className="admin-iso-report__accounts">
      {items.map((item) => {
        const skuId = typeof item?.skuId === "string" ? item.skuId : "";
        const flags = Array.isArray(item?.tradeFlags) ? item.tradeFlags.join(", ") : "";
        return (
          <li key={skuId}>
            <span>
              {displayNameForSku(skuId)}
              {flags ? ` (${flags})` : ""}
            </span>
            <code>{skuId}</code>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * @param {object} props
 * @param {Array<{ uid: string; displayName?: string; email?: string }>} props.collectors
 * @param {boolean} props.collectorsLoading
 * @param {Error | null} [props.collectorsError]
 */
export function TradeMatchesReport({ collectors, collectorsLoading, collectorsError = null }) {
  const {
    pairs,
    excludedUids,
    truncated,
    totalPairCount,
    loading,
    refreshing,
    error,
    accountUidFilter,
    setAccountUidFilter,
    refresh,
    displayNameForUid,
    displayNameForSku,
    filterAndSortPairs,
  } = useAdminTradeMatchesReport(true, collectors);

  const [search, setSearch] = useState("");
  const [minMatchCount, setMinMatchCount] = useState("");
  const [sortKey, setSortKey] = useState("matchCount");
  const [sortDirection, setSortDirection] = useState("desc");
  const [pagination, setPagination] = useState({ filterKey: "", page: 0 });

  const parsedMinMatchCount = minMatchCount === "" ? 0 : Number.parseInt(minMatchCount, 10);
  const filterKey = `${accountUidFilter}\0${search}\0${parsedMinMatchCount}\0${sortKey}\0${sortDirection}`;
  const page = pagination.filterKey === filterKey ? pagination.page : 0;
  const setPage = (next) => {
    const resolved = typeof next === "function" ? next(page) : next;
    setPagination({ filterKey, page: resolved });
  };

  const excludedUidSet = useMemo(() => new Set(excludedUids), [excludedUids]);

  const collectorOptions = useMemo(
    () =>
      [...collectors]
        .filter((collector) => !excludedUidSet.has(collector.uid))
        .map((collector) => ({
          uid: collector.uid,
          label:
            typeof collector.displayName === "string" && collector.displayName.trim()
              ? collector.displayName.trim()
              : collector.uid,
        }))
        .sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: "base" })),
    [collectors, excludedUidSet],
  );

  const hasClientFilters = Boolean(
    accountUidFilter ||
      search.trim() ||
      (Number.isFinite(parsedMinMatchCount) && parsedMinMatchCount > 0),
  );

  const visibleRows = useMemo(
    () =>
      filterAndSortPairs(
        {
          accountUid: accountUidFilter,
          search,
          minMatchCount: Number.isFinite(parsedMinMatchCount) ? parsedMinMatchCount : 0,
        },
        { key: sortKey, direction: sortDirection },
      ),
    [accountUidFilter, filterAndSortPairs, parsedMinMatchCount, search, sortDirection, sortKey],
  );

  const pageState = useMemo(
    () => paginateAdminTradeMatchRows(visibleRows, page, ADMIN_TRADE_MATCHES_PAGE_SIZE),
    [page, visibleRows],
  );

  const excludedCollectors = useMemo(() => {
    return excludedUids.map((uid) => ({ uid, displayName: displayNameForUid(uid) }));
  }, [displayNameForUid, excludedUids]);

  const reportLoading = loading || collectorsLoading;

  return (
    <section className="collection-page admin-iso-report">
      <header className="collection-page__header">
        <AdminNav />
        <Link className="admin-page__back" to="/admin/reports">
          All reports
        </Link>
        <h1>Trade matches</h1>
        <p>
          Pairs of collectors where spare / up-for-trade items on one side align with ISO or
          below-keep needs on the other. Accounts listed under{" "}
          <Link to="/admin/reports/iso">Global ISO</Link> exclusions never appear on either side.
        </p>
      </header>

      {error ? (
        <div className="collection-page__error">
          Failed to load trade matches report. {error.message ?? "Please try again in a moment."}
        </div>
      ) : null}
      {collectorsError ? (
        <p className="admin-iso-report__collector-notice" role="status">
          Collector names may be incomplete — could not load the directory (
          {collectorsError.message ?? "please try again"}).
        </p>
      ) : null}
      {truncated ? (
        <p className="admin-iso-report__sync-notice" role="status">
          Showing the top {pairs.length} of {totalPairCount} mutual pairs (sorted by matched SKU
          count). Narrow the account filter and refresh to focus results.
        </p>
      ) : null}

      <div className="admin-iso-report__filters">
        <label className="admin-iso-report__filter">
          <span>Account (server filter)</span>
          <select
            value={accountUidFilter}
            onChange={(event) => setAccountUidFilter(event.target.value)}
          >
            <option value="">All collectors</option>
            {collectorOptions.map((option) => (
              <option key={option.uid} value={option.uid}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label className="admin-iso-report__filter">
          <span>Search</span>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Name, uid, or SKU"
          />
        </label>
        <label className="admin-iso-report__filter">
          <span>Minimum matched SKUs</span>
          <input
            type="number"
            min={0}
            value={minMatchCount}
            onChange={(event) => setMinMatchCount(event.target.value)}
            placeholder="0"
          />
        </label>
        <label className="admin-iso-report__filter">
          <span>Sort by</span>
          <select value={sortKey} onChange={(event) => setSortKey(event.target.value)}>
            <option value="matchCount">Matched SKU count</option>
            <option value="left">Left account</option>
            <option value="right">Right account</option>
            <option value="pair">Pair id</option>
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

      {reportLoading ? <p>Loading trade matches…</p> : null}

      {!reportLoading && !error ? (
        <p className="admin-iso-report__summary" aria-live="polite">
          {pageState.totalRows} pair{pageState.totalRows === 1 ? "" : "s"}
          {accountUidFilter ? ` involving ${displayNameForUid(accountUidFilter)}` : ""} ·{" "}
          {pairs.length} loaded from server
        </p>
      ) : null}

      {!reportLoading && !error && pageState.totalRows === 0 ? (
        <p>
          {hasClientFilters
            ? "No trade matches match the current filters."
            : "No mutual trade matches were found."}
        </p>
      ) : null}

      {!reportLoading && !error && pageState.totalRows > 0 ? (
        <>
          <div className="admin-iso-report__table-wrap">
            <table className="admin-iso-report__table">
              <thead>
                <tr>
                  <th scope="col">Left collector</th>
                  <th scope="col">Right collector</th>
                  <th scope="col">Matched SKUs</th>
                  <th scope="col">Items left → right</th>
                  <th scope="col">Items right → left</th>
                </tr>
              </thead>
              <tbody>
                {pageState.rows.map((pair) => {
                  const leftToRight = pair.lanes?.flatMap((lane) => lane.leftCanSend ?? []) ?? [];
                  const rightToLeft = pair.lanes?.flatMap((lane) => lane.rightCanSend ?? []) ?? [];
                  return (
                    <tr key={`${pair.leftUid}|${pair.rightUid}`}>
                      <td>
                        <Link to={`/admin/${pair.leftUid}`}>{displayNameForUid(pair.leftUid)}</Link>
                      </td>
                      <td>
                        <Link to={`/admin/${pair.rightUid}`}>
                          {displayNameForUid(pair.rightUid)}
                        </Link>
                      </td>
                      <td>{pair.matchCount}</td>
                      <td>{formatPileItems(leftToRight, displayNameForSku)}</td>
                      <td>{formatPileItems(rightToLeft, displayNameForSku)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="admin-iso-report__filter admin-iso-report__filter--actions">
            <button
              type="button"
              disabled={!pageState.hasPrevious}
              onClick={() => setPage((value) => Math.max(0, value - 1))}
            >
              Previous
            </button>
            <span>
              Page {pageState.page + 1} / {pageState.totalPages}
            </span>
            <button
              type="button"
              disabled={!pageState.hasNext}
              onClick={() => setPage((value) => value + 1)}
            >
              Next
            </button>
          </div>
        </>
      ) : null}

      <p className="admin-page__note">
        Item lists per direction mirror the Matches page engine and are capped at 100 SKUs per lane
        (same limit as collector-facing matches).
      </p>

      <section className="admin-iso-report__excluded" aria-labelledby="trade-excluded-heading">
        <h2 id="trade-excluded-heading">Excluded via ISO report settings</h2>
        {excludedCollectors.length === 0 ? (
          <p>No accounts are excluded.</p>
        ) : (
          <ul className="admin-iso-report__excluded-list">
            {excludedCollectors.map((collector) => (
              <li key={collector.uid}>
                <span>{collector.displayName}</span>
                <Link to="/admin/reports/iso">Manage in ISO report</Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </section>
  );
}
