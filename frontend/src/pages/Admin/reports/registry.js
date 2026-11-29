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
    id: "owned-vs-wanted",
    title: "Most owned vs most wanted",
    description:
      "Top SKUs by owning collectors alongside top ISO demand, with overlap highlighted.",
    path: "/admin/reports/owned-vs-wanted",
  },
]);

export function getAdminReportById(id) {
  return ADMIN_REPORTS.find((report) => report.id === id) ?? null;
}
