import { describe, expect, it } from "vitest";
import {
  aggregateActivationBySignupWeek,
  buildTimeToFirstItemStats,
  formatActivationRate,
  formatDurationMs,
  medianOf,
} from "./aggregateActivationReport";

describe("aggregateActivationBySignupWeek", () => {
  it("groups signups by UTC week and computes activation rate", () => {
    const weekA = Date.UTC(2025, 0, 6); // Mon 6 Jan 2025
    const rows = aggregateActivationBySignupWeek([
      {
        uid: "1",
        signedUpAtMs: weekA + 1 * 24 * 60 * 60 * 1000,
        earliestCurrentItemAtMs: weekA + 2 * 24 * 60 * 60 * 1000,
      },
      {
        uid: "2",
        signedUpAtMs: weekA + 2 * 24 * 60 * 60 * 1000,
        earliestCurrentItemAtMs: null,
      },
    ]);

    expect(rows).toHaveLength(1);
    expect(rows[0].signups).toBe(2);
    expect(rows[0].withCurrentItem).toBe(1);
    expect(rows[0].currentItemShare).toBe(0.5);
    expect(formatActivationRate(rows[0].currentItemShare)).toBe("50%");
  });
});

describe("buildTimeToFirstItemStats", () => {
  it("computes median and buckets for activated accounts", () => {
    const signedUp = Date.parse("2025-01-01T00:00:00.000Z");
    const stats = buildTimeToFirstItemStats([
      { uid: "a", signedUpAtMs: signedUp, earliestCurrentItemAtMs: signedUp + 30 * 60 * 1000 },
      {
        uid: "b",
        signedUpAtMs: signedUp,
        earliestCurrentItemAtMs: signedUp + 2 * 24 * 60 * 60 * 1000,
      },
      { uid: "c", signedUpAtMs: signedUp, earliestCurrentItemAtMs: null },
    ]);

    expect(stats.sampleSize).toBe(2);
    const deltaA = 30 * 60 * 1000;
    const deltaB = 2 * 24 * 60 * 60 * 1000;
    expect(stats.medianMs).toBe((deltaA + deltaB) / 2);
    expect(stats.buckets.find((bucket) => bucket.id === "under1h")?.count).toBe(1);
    expect(stats.buckets.find((bucket) => bucket.id === "under7d")?.count).toBe(1);
    expect(formatDurationMs(stats.medianMs)).not.toBe("—");
  });
});

describe("medianOf", () => {
  it("returns null for an empty list", () => {
    expect(medianOf([])).toBeNull();
  });
});
