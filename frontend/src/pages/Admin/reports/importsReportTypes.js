/** @typedef {{ importCount: string; successRate: string; itemsAdded: string }} CsvNotTrackedLabels */

/**
 * @typedef {{
 *   trackedInFirestore: boolean,
 *   notTrackedYet: string[],
 *   analyticsEvent?: string,
 * }} CsvBulkImportSection
 */

/**
 * @typedef {{
 *   configSource: string,
 *   caps: { perUserDailyCap: number, perUserMonthlyCap: number, globalDailyCap: number },
 *   globalToday: {
 *     date: string,
 *     photosUsed: number,
 *     dailyCap: number,
 *     utilizationPercent: number | null,
 *   },
 *   usageUsers: {
 *     totalWithUsageDocs: number,
 *     fetched: number,
 *     fetchLimit: number,
 *     truncated: boolean,
 *     activeToday: number,
 *     activeThisMonth: number,
 *     photosThisMonthSum: number | null,
 *     photosThisMonthSumNote: string | null,
 *   },
 *   notTrackedYet: string[],
 *   notTrackedYetNote?: string,
 *   topUsers: Array<{
 *     uid: string,
 *     dailyCount: number,
 *     monthlyCount: number,
 *     dailyCap: number,
 *     monthlyCap: number,
 *     lastUsedAtMs: number | null,
 *   }>,
 * }} AiPhotoImportSection
 */

/**
 * @typedef {{
 *   generatedAtMs: number,
 *   period: { utcDay: string, utcMonth: string },
 *   csvBulkImport: CsvBulkImportSection,
 *   aiPhotoImport: AiPhotoImportSection,
 * }} AdminImportsReportPayload
 */

export {};
