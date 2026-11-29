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
    id: "growth",
    title: "Growth",
    description:
      "Weekly new signups and 7-day / 30-day active accounts from Auth and collection activity.",
    path: "/admin/reports/growth",
  },
  {
    id: "activation",
    title: "Activation (current collection)",
    description:
      "Weekly share of new accounts that currently hold a collection item, and signup-to-earliest-current-item timing (Firestore snapshot).",
    path: "/admin/reports/activation",
  },
]);

export function getAdminReportById(id) {
  return ADMIN_REPORTS.find((report) => report.id === id) ?? null;
}
