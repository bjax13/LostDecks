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
    id: "trade-matches",
    title: "Trade matches",
    description:
      "Mutual trade pairs where spare or up-for-trade items align with another collector's ISO or below-keep needs.",
    path: "/admin/reports/trade-matches",
  },
]);

export function getAdminReportById(id) {
  return ADMIN_REPORTS.find((report) => report.id === id) ?? null;
}
