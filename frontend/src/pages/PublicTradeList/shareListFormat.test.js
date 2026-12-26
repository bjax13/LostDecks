import { describe, expect, it } from "vitest";
import { formatPublicShareLists } from "./shareListFormat.js";

describe("formatPublicShareLists", () => {
  it("formats ISO names and UFT quantities, falling back to the SKU id", () => {
    const formatted = formatPublicShareLists({
      iso: "LT24-ELS-01-DUN,UNKNOWN-SKU",
      uft: "LT24-ELS-01-FOIL:2,UNKNOWN-UFT:1",
    });

    expect(formatted.iso[0]).toMatch(/Elsecaller|#01|LT24-ELS-01-DUN/);
    expect(formatted.iso).toContain("UNKNOWN-SKU");
    expect(formatted.uft.some((line) => line.includes("×2"))).toBe(true);
    expect(formatted.uft).toContain("UNKNOWN-UFT");
  });
});
