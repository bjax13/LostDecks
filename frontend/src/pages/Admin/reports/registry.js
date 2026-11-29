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
    id: "imports",
    title: "Imports (CSV & AI photo)",
    description: "Bulk CSV import tracking status and AI photo import usage vs configured caps.",
    path: "/admin/reports/imports",
  },
]);

export function getAdminReportById(id) {
  return ADMIN_REPORTS.find((report) => report.id === id) ?? null;
}
