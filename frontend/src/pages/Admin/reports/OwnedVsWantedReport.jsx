import { useMemo } from "react";
import { Link } from "react-router-dom";
import { AdminNav } from "../AdminNav";
import { ADMIN_REPORT_TOP_N } from "./adminReportsConfig";
import { useOwnedVsWantedReport } from "./useOwnedVsWantedReport";

/**
 * @param {object} props
 * @param {Array<{ skuId: string; count: number }>} props.rows
 * @param {Set<string>} props.overlapSet
 * @param {(skuId: string) => string} props.displayNameForSku
 * @param {string} props.caption
 */
function RankedSkuTable({ rows, overlapSet, displayNameForSku, caption }) {
  if (rows.length === 0) {
    return <p>No ranked items yet.</p>;
  }

  return (
    <div className="admin-iso-report__table-wrap">
      <table className="admin-iso-report__table admin-owned-wanted__table">
        <caption className="visually-hidden">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Rank</th>
            <th scope="col">Item</th>
            <th scope="col">SKU</th>
            <th scope="col">Accounts</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => {
            const inBoth = overlapSet.has(row.skuId);
            return (
              <tr
                key={row.skuId}
                className={inBoth ? "admin-owned-wanted__row--overlap" : undefined}
              >
                <td>{index + 1}</td>
                <td>
                  {displayNameForSku(row.skuId)}
                  {inBoth ? <span className="admin-owned-wanted__badge">In both lists</span> : null}
                </td>
                <td>
                  <code>{row.skuId}</code>
                </td>
                <td>{row.count}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function OwnedVsWantedReport() {
  const {
    ownedTop,
    isoTop,
    overlapSkuIds,
    overlapSet,
    totalOwnedSkus,
    totalIsoSkus,
    excludedUids,
    loading,
    refreshing,
    loadError,
    configSyncError,
    refresh,
    displayNameForSku,
  } = useOwnedVsWantedReport(true, ADMIN_REPORT_TOP_N);

  const exclusionNote = useMemo(() => {
    if (excludedUids.length === 0) {
      return null;
    }
    return `${excludedUids.length} account${excludedUids.length === 1 ? "" : "s"} excluded via the ISO report settings (Manage on the Global ISO report).`;
  }, [excludedUids.length]);

  return (
    <section className="collection-page admin-owned-wanted-report">
      <header className="collection-page__header">
        <AdminNav />
        <Link className="admin-page__back" to="/admin/reports">
          All reports
        </Link>
        <h1>Most owned vs most wanted</h1>
        <p>
          Top {ADMIN_REPORT_TOP_N} SKUs by how many collectors own at least one copy (quantity &gt;
          0), compared with the top {ADMIN_REPORT_TOP_N} by explicit ISO marks. Rows highlighted
          when a SKU appears in both rankings.
        </p>
      </header>

      {loadError ? (
        <div className="collection-page__error">
          Failed to load report. {loadError.message ?? "Please try again in a moment."}
        </div>
      ) : null}
      {configSyncError ? (
        <p className="admin-iso-report__sync-notice" role="alert">
          Exclusion list may be out of sync ({configSyncError.message ?? "could not load settings"}
          ). Showing the last loaded data.
        </p>
      ) : null}
      {exclusionNote ? (
        <p className="admin-owned-wanted__exclusion-note" role="status">
          {exclusionNote}
        </p>
      ) : null}

      <div className="admin-iso-report__filters">
        <div className="admin-iso-report__filter admin-iso-report__filter--actions">
          <span>Data</span>
          <button type="button" disabled={loading || refreshing} onClick={() => refresh()}>
            {refreshing ? "Refreshing…" : "Refresh data"}
          </button>
        </div>
      </div>

      {loading ? <p>Loading collection data…</p> : null}

      {!loading && !loadError ? (
        <p className="admin-iso-report__summary" aria-live="polite">
          {totalOwnedSkus} SKU{totalOwnedSkus === 1 ? "" : "s"} with owners · {totalIsoSkus} with
          ISO marks · {overlapSkuIds.length} overlap in top {ADMIN_REPORT_TOP_N}
        </p>
      ) : null}

      {!loading && !loadError ? (
        <div className="admin-owned-wanted__columns">
          <section aria-labelledby="owned-heading">
            <h2 id="owned-heading">Most owned</h2>
            <p className="admin-owned-wanted__column-note">
              Distinct accounts with quantity &gt; 0.
            </p>
            <RankedSkuTable
              rows={ownedTop}
              overlapSet={overlapSet}
              displayNameForSku={displayNameForSku}
              caption="Most owned SKUs"
            />
          </section>
          <section aria-labelledby="iso-heading">
            <h2 id="iso-heading">Most wanted (ISO)</h2>
            <p className="admin-owned-wanted__column-note">Distinct accounts with an ISO flag.</p>
            <RankedSkuTable
              rows={isoTop}
              overlapSet={overlapSet}
              displayNameForSku={displayNameForSku}
              caption="Most ISO SKUs"
            />
          </section>
        </div>
      ) : null}
    </section>
  );
}
