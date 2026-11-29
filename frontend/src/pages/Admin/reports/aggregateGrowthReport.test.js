import { describe, expect, it } from "vitest";
import {
  aggregateGrowthReport,
  buildRecentWeekStarts,
  formatWeekLabel,
  GROWTH_WEEK_COUNT,
  startOfUtcWeek,
} from "./aggregateGrowthReport";

describe("startOfUtcWeek", () => {
  it("aligns to Monday 00:00 UTC", () => {
    // Wednesday 2024-01-03
    expect(startOfUtcWeek(Date.parse("2024-01-03T15:00:00.000Z"))).toBe(
      Date.parse("2024-01-01T00:00:00.000Z"),
    );
  });
});

describe("aggregateGrowthReport", () => {
  const referenceMs = Date.parse("2024-03-20T12:00:00.000Z");
  const weekStarts = buildRecentWeekStarts(referenceMs, GROWTH_WEEK_COUNT);

  it("counts signups into UTC week buckets", () => {
    const report = aggregateGrowthReport(
      [
        { createdAtMs: weekStarts[10] + 1000, lastActiveAtMs: referenceMs - 1000 },
        { createdAtMs: weekStarts[11] + 1000, lastActiveAtMs: referenceMs - 2_000_000 },
        { createdAtMs: weekStarts[11] + 2000, lastActiveAtMs: null },
      ],
      { referenceMs },
    );

    expect(report.weeklySignups[10].count).toBe(1);
    expect(report.weeklySignups[11].count).toBe(2);
    expect(report.totalAccounts).toBe(3);
    expect(report.accountsWithSignup).toBe(3);
  });

  it("counts accounts active in the last 7 and 30 days", () => {
    const report = aggregateGrowthReport(
      [
        { createdAtMs: weekStarts[0], lastActiveAtMs: referenceMs - 2 * 86_400_000 },
        { createdAtMs: weekStarts[0], lastActiveAtMs: referenceMs - 10 * 86_400_000 },
        { createdAtMs: weekStarts[0], lastActiveAtMs: referenceMs - 40 * 86_400_000 },
      ],
      { referenceMs },
    );

    expect(report.active7Day).toBe(1);
    expect(report.active30Day).toBe(2);
  });

  it("formats week labels for the table", () => {
    expect(formatWeekLabel(Date.parse("2024-01-01T00:00:00.000Z"))).toMatch(/Jan/);
  });
});
