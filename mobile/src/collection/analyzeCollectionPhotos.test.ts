jest.mock("../lib/firebase", () => ({ functions: null }));

import { parseAnalyzeCollectionPhotosResponse } from "./analyzeCollectionPhotos";

describe("parseAnalyzeCollectionPhotosResponse", () => {
  it("parses extractions and meta from callable data", () => {
    const parsed = parseAnalyzeCollectionPhotosResponse({
      extractions: [{ name: "Elsecaller", kind: "card" }],
      meta: { estimatedCostUsd: 0.01, imageCount: 1 },
    });
    expect(parsed.extractions).toHaveLength(1);
    expect(parsed.meta?.estimatedCostUsd).toBe(0.01);
  });
});
