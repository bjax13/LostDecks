import { formatShareUpdatedAt } from "./shareUpdatedAtFormat";

describe("formatShareUpdatedAt", () => {
  const sample = new Date("2024-06-15T18:30:00.000Z");

  it("uses Intl.DateTimeFormat when passed as formatter", () => {
    const formatter = new Intl.DateTimeFormat("en-US", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "UTC",
    });
    const label = formatShareUpdatedAt(sample, formatter);
    expect(label).toBe("Jun 15, 2024, 6:30 PM");
    expect(label).not.toContain("T");
  });

  it("formats ISO strings", () => {
    const formatter = new Intl.DateTimeFormat("en-US", {
      dateStyle: "medium",
      timeZone: "UTC",
    });
    expect(formatShareUpdatedAt("2024-06-15T18:30:00.000Z", formatter)).toBe("Jun 15, 2024");
  });
});
