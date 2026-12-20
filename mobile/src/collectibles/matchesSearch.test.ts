import type { CollectibleRecord } from "../types/collectible";
import { collectibleMatchesSearchTerm } from "./matchesSearch";

const sample = {
  id: "LT24-ELS-01",
  displayName: "Elsecaller #01",
  searchTokens: "lt24-els-01 els elsecaller #01",
} as CollectibleRecord;

describe("collectibleMatchesSearchTerm", () => {
  it("matches case-insensitive substring searches", () => {
    expect(collectibleMatchesSearchTerm(sample, "Elsecaller")).toBe(true);
    expect(collectibleMatchesSearchTerm(sample, "lt24")).toBe(true);
  });

  it("rejects non-matching queries", () => {
    expect(collectibleMatchesSearchTerm(sample, "mistborn")).toBe(false);
  });
});
