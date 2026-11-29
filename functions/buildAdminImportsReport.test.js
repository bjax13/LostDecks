"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  buildAdminImportsReport,
  effectiveGlobalDailyUsage,
  effectiveUserUsage,
} = require("./buildAdminImportsReport");

const FIXED_NOW = Date.parse("2026-03-15T14:00:00.000Z");

const DEFAULT_CAPS = {
  perUserDailyCap: 20,
  perUserMonthlyCap: 100,
  globalDailyCap: 500,
};

test("effectiveUserUsage resets counts when period keys do not match now", () => {
  const usage = effectiveUserUsage(
    {
      dailyDate: "2026-03-14",
      dailyCount: 9,
      monthlyMonth: "2026-02",
      monthlyCount: 40,
    },
    FIXED_NOW,
  );
  assert.equal(usage.dailyCount, 0);
  assert.equal(usage.monthlyCount, 0);
  assert.equal(usage.dailyDate, "2026-03-15");
  assert.equal(usage.monthlyMonth, "2026-03");
});

test("effectiveGlobalDailyUsage resets stale global daily count", () => {
  const global = effectiveGlobalDailyUsage({ dailyDate: "2026-01-01", dailyCount: 88 }, FIXED_NOW);
  assert.equal(global.dailyCount, 0);
  assert.equal(global.dailyDate, "2026-03-15");
});

test("buildAdminImportsReport marks CSV metrics as not tracked", () => {
  const report = buildAdminImportsReport({
    caps: DEFAULT_CAPS,
    configData: null,
    globalData: { dailyDate: "2026-03-15", dailyCount: 12 },
    usageDocs: [],
    usageDocCount: 0,
    nowMs: FIXED_NOW,
  });
  assert.equal(report.csvBulkImport.trackedInFirestore, false);
  assert.deepEqual(report.csvBulkImport.notTrackedYet, [
    "importCount",
    "successRate",
    "itemsAdded",
  ]);
});

test("buildAdminImportsReport aggregates AI usage against caps", () => {
  const report = buildAdminImportsReport({
    caps: DEFAULT_CAPS,
    configData: { perUserDailyCap: 25 },
    globalData: { dailyDate: "2026-03-15", dailyCount: 50 },
    usageDocs: [
      {
        id: "user-a",
        data: {
          dailyDate: "2026-03-15",
          dailyCount: 5,
          monthlyMonth: "2026-03",
          monthlyCount: 30,
        },
      },
      {
        id: "user-b",
        data: {
          dailyDate: "2026-03-15",
          dailyCount: 0,
          monthlyMonth: "2026-03",
          monthlyCount: 10,
        },
      },
    ],
    usageDocCount: 2,
    nowMs: FIXED_NOW,
  });

  assert.equal(report.aiPhotoImport.configSource, "firestore");
  assert.equal(report.aiPhotoImport.globalToday.photosUsed, 50);
  assert.equal(report.aiPhotoImport.globalToday.dailyCap, 500);
  assert.equal(report.aiPhotoImport.usageUsers.activeToday, 1);
  assert.equal(report.aiPhotoImport.usageUsers.activeThisMonth, 2);
  assert.equal(report.aiPhotoImport.usageUsers.photosThisMonthSum, 40);
  assert.equal(report.aiPhotoImport.topUsers[0].uid, "user-a");
  assert.ok(report.aiPhotoImport.notTrackedYet.includes("successRate"));
});

test("buildAdminImportsReport omits per-user aggregates when usage fetch is truncated", () => {
  const usageDocs = [
    {
      id: "user-a",
      data: {
        dailyDate: "2026-03-15",
        dailyCount: 1,
        monthlyMonth: "2026-03",
        monthlyCount: 1,
      },
    },
  ];
  const report = buildAdminImportsReport({
    caps: DEFAULT_CAPS,
    configData: null,
    globalData: { dailyDate: "2026-03-15", dailyCount: 1 },
    usageDocs,
    usageDocCount: 600,
    usageFetchLimit: 500,
    nowMs: FIXED_NOW,
  });

  assert.equal(report.aiPhotoImport.usageUsers.truncated, true);
  assert.equal(report.aiPhotoImport.usageUsers.activeToday, null);
  assert.equal(report.aiPhotoImport.topUsers.length, 0);
});
