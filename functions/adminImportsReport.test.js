"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { getAdminImportsReportHandler } = require("./adminImportsReport");

test("getAdminImportsReportHandler rejects non-admin callers", async () => {
  await assert.rejects(
    () => getAdminImportsReportHandler({ auth: { uid: "user", token: {} } }),
    (err) => err.code === "permission-denied",
  );
});

test("getAdminImportsReportHandler returns built report for admin", async () => {
  const mockDb = {
    collection(name) {
      if (name === "config") {
        return {
          doc(id) {
            return {
              get: async () => ({ exists: false }),
            };
          },
        };
      }
      if (name === "aiPhotoImportGlobal") {
        return {
          doc() {
            return {
              get: async () => ({
                exists: true,
                data: () => ({ dailyDate: "2026-03-15", dailyCount: 3 }),
              }),
            };
          },
        };
      }
      if (name === "aiPhotoImportUsage") {
        return {
          limit() {
            return {
              get: async () => ({
                docs: [{ id: "u1", data: () => ({ dailyDate: "2026-03-15", dailyCount: 2 }) }],
              }),
            };
          },
          count() {
            return {
              get: async () => ({ data: () => ({ count: 1 }) }),
            };
          },
        };
      }
      throw new Error(`unexpected collection ${name}`);
    },
  };

  const report = await getAdminImportsReportHandler(
    { auth: { uid: "admin", token: { admin: true } } },
    { db: mockDb, nowMs: Date.parse("2026-03-15T12:00:00.000Z") },
  );

  assert.equal(report.aiPhotoImport.globalToday.photosUsed, 3);
  assert.equal(report.csvBulkImport.trackedInFirestore, false);
});
