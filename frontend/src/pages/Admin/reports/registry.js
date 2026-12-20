/** @typedef {{ id: string; title: string; description: string; path: string }} AdminReportDefinition */

/** @type {readonly AdminReportDefinition[]} */
export const ADMIN_REPORTS = Object.freeze([
  {
    id: "iso",
    title: "Global In Search Of (ISO)",
    description: "Every SKU marked ISO across all collectors, with who wants each item.",
    path: "/admin/reports/iso",
  },
  {
    id: "retention-cohorts",
    title: "Retention cohorts",
    description: "Signup-week cohorts and collection-activity return at weeks 1, 4, and 12.",
    path: "/admin/reports/retention-cohorts",
  },
  {
    id: "collection-depth",
    title: "Collection depth",
    description:
      "Histogram of catalog SKUs per account, plus per-collector card and pin coverage versus the bundled catalog.",
    path: "/admin/reports/collection-depth",
  },
  {
    id: "owned-vs-wanted",
    title: "Most owned vs most wanted",
    description:
      "Top SKUs by owning collectors alongside top ISO demand, with overlap highlighted.",
    path: "/admin/reports/owned-vs-wanted",
  },
  {
    id: "growth",
    title: "Growth",
    description:
      "Weekly new signups and 7-day / 30-day active accounts from Auth and collection activity.",
    path: "/admin/reports/growth",
  },
  {
    id: "trade-matches",
    title: "Trade matches",
    description:
      "Mutual trade pairs where spare or up-for-trade items align with another collector's ISO or below-keep needs.",
    path: "/admin/reports/trade-matches",
  },
  {
    id: "activation",
    title: "Activation (current collection)",
    description:
      "Weekly share of new accounts that currently hold a collection item, and signup-to-earliest-current-item timing (Firestore snapshot).",
    path: "/admin/reports/activation",
  },
  {
    id: "data-quality",
    title: "Errors & data quality",
    description:
      "Catalog mismatches in saved collection rows (unknown SKUs, invalid finish). Import failures are not persisted yet.",
    path: "/admin/reports/data-quality",
  },
  {
    id: "imports",
    title: "Imports (CSV & AI photo)",
    description: "Bulk CSV import tracking status and AI photo import usage vs configured caps.",
    path: "/admin/reports/imports",
  },
]);

export function getAdminReportById(id) {
  return ADMIN_REPORTS.find((report) => report.id === id) ?? null;
}
