jest.mock("../lib/firebase", () => ({ db: null }));

import { matchExtractionsToCatalog } from "./aiPhotoImportMatcher";

describe("matchExtractionsToCatalog", () => {
  it("matches printed sku ids directly", () => {
    const [match] = matchExtractionsToCatalog([
      { printedId: "LT24-ELS-01-DUN", confidence: 0.9, kind: "card" },
    ]);
    expect(match.skuId).toBe("LT24-ELS-01-DUN");
    expect(match.matchConfidence).toBeGreaterThan(0.5);
  });
});
