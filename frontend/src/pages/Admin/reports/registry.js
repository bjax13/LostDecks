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
    id: "collection-depth",
    title: "Collection depth",
    description:
      "Histogram of catalog SKUs per account, plus per-collector card and pin coverage versus the bundled catalog.",
    path: "/admin/reports/collection-depth",
  },
  {
    id: "growth",
    title: "Growth",
    description:
      "Weekly new signups and 7-day / 30-day active accounts from Auth and collection activity.",
    path: "/admin/reports/growth",
  },
]);

export function getAdminReportById(id) {
  return ADMIN_REPORTS.find((report) => report.id === id) ?? null;
}
