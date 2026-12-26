import { collectiblesIndex } from "./collectibles";

describe("catalog search index", () => {
  it("indexes pins for text search", () => {
    const pins = collectiblesIndex.filter((c) => c.category === "pin");
    expect(pins.length).toBeGreaterThan(0);
    const match = pins.filter((p) => p.searchTokens.includes("pin"));
    expect(match.length).toBe(pins.length);
  });

  it("supports sorting by id", () => {
    const sorted = [...collectiblesIndex].sort((a, b) => a.id.localeCompare(b.id));
    expect(sorted[0].id.localeCompare(sorted[sorted.length - 1].id)).toBeLessThanOrEqual(0);
  });
});
