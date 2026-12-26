import { beforeEach, describe, expect, it, vi } from "vitest";

const mockHttpsCallable = vi.hoisted(() => vi.fn());
const firebaseState = vi.hoisted(() => ({ functions: { app: "test" } }));

vi.mock("firebase/functions", () => ({
  httpsCallable: (...args) => mockHttpsCallable(...args),
}));

vi.mock("../../../lib/firebase", () => firebaseState);

describe("analyzeCollectionPhotos", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    firebaseState.functions = { app: "test" };
  });

  it("throws when Cloud Functions are not configured", async () => {
    firebaseState.functions = null;
    const { analyzeCollectionPhotos } = await import("./analyzeCollectionPhotos.js");
    await expect(analyzeCollectionPhotos([])).rejects.toThrow(
      "Cloud Functions are not configured.",
    );
  });

  it("returns callable data and falls back to an empty object", async () => {
    const callable = vi
      .fn()
      .mockResolvedValueOnce({ data: { extractions: [{ skuId: "PIN-CF-01" }] } })
      .mockResolvedValueOnce({});
    mockHttpsCallable.mockReturnValue(callable);
    const { analyzeCollectionPhotos } = await import("./analyzeCollectionPhotos.js");

    await expect(
      analyzeCollectionPhotos([{ mimeType: "image/jpeg", dataBase64: "abc" }]),
    ).resolves.toEqual({
      extractions: [{ skuId: "PIN-CF-01" }],
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      firebaseState.functions,
      "analyzeCollectionPhotos",
      {
        timeout: 120_000,
      },
    );
    await expect(analyzeCollectionPhotos([])).resolves.toEqual({});
  });
});
