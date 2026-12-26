import { describe, expect, it } from "vitest";
import { ADMIN_REPORTS, getAdminReportById } from "./registry.js";

describe("admin reports registry", () => {
  it("looks up a report by id and returns null for unknown ids", () => {
    expect(getAdminReportById("iso")?.path).toBe("/admin/reports/iso");
    expect(getAdminReportById("missing")).toBeNull();
    expect(ADMIN_REPORTS.length).toBeGreaterThan(0);
  });
});
