/** @jest-environment node */

jest.mock("./firebase", () => ({ db: null }));
jest.mock("../collection/isoUftPost", () => ({
  buildIsoUftSkuLists: () => ({ iso: [], uft: [] }),
}));
jest.mock("./userPreferences", () => ({ updateUserPreferences: jest.fn() }));

import { Timestamp } from "firebase/firestore";
import { formatShareUpdatedAt } from "./tradeShares";

describe("formatShareUpdatedAt", () => {
  const sample = new Date("2024-06-15T18:30:00.000Z");

  it("formats with Intl.DateTimeFormat (not raw ISO)", () => {
    const formatter = new Intl.DateTimeFormat("en-US", {
      dateStyle: "medium",
      timeStyle: "short",
    });
    const label = formatShareUpdatedAt(sample, formatter);
    expect(label).toBeTruthy();
    expect(label).not.toMatch(/2024-06-15T18:30:00/);
    expect(label).toMatch(/Jun/);
  });

  it("formats Firestore Timestamp values", () => {
    const ts = Timestamp.fromDate(sample);
    const label = formatShareUpdatedAt(ts, null);
    expect(label).toBeTruthy();
    expect(label).not.toMatch(/T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
  });

  it("parses ISO strings when no formatter is provided", () => {
    const label = formatShareUpdatedAt("2024-06-15T18:30:00.000Z", null);
    expect(label).toMatch(/Jun/);
    expect(label).not.toContain("2024-06-15T18:30:00.000Z");
  });
});
