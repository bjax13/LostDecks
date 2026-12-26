import { afterEach, describe, expect, it, vi } from "vitest";
import { preparePhotoForAiImport } from "./aiPhotoImportImage.js";

describe("preparePhotoForAiImport", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  function stubCanvas({ context = { drawImage: vi.fn() }, blob = new Blob(["jpeg-bytes"]) } = {}) {
    const canvas = {
      width: 0,
      height: 0,
      getContext: vi.fn(() => context),
      toBlob: vi.fn((callback) => {
        callback(blob);
      }),
    };
    const originalCreateElement = document.createElement.bind(document);
    vi.spyOn(document, "createElement").mockImplementation((tag) => {
      if (tag === "canvas") {
        return canvas;
      }
      return originalCreateElement(tag);
    });
    return canvas;
  }

  it("downscales a large photo and returns jpeg base64", async () => {
    const close = vi.fn();
    vi.stubGlobal(
      "createImageBitmap",
      vi.fn(async () => ({ width: 3200, height: 1600, close })),
    );
    const canvas = stubCanvas();

    const prepared = await preparePhotoForAiImport(new File(["img"], "pin.jpg"));

    expect(canvas.width).toBe(1600);
    expect(canvas.height).toBe(800);
    expect(close).toHaveBeenCalled();
    expect(prepared.mimeType).toBe("image/jpeg");
    expect(prepared.byteLength).toBeGreaterThan(0);
    expect(prepared.dataBase64).toBe(btoa("jpeg-bytes"));
  });

  it("keeps a small photo at its original size", async () => {
    vi.stubGlobal(
      "createImageBitmap",
      vi.fn(async () => ({ width: 40, height: 20, close: vi.fn() })),
    );
    const canvas = stubCanvas();

    await preparePhotoForAiImport(new File(["img"], "pin.jpg"));

    expect(canvas.width).toBe(40);
    expect(canvas.height).toBe(20);
  });

  it("throws when the canvas context is missing", async () => {
    vi.stubGlobal(
      "createImageBitmap",
      vi.fn(async () => ({ width: 10, height: 10, close: vi.fn() })),
    );
    stubCanvas({ context: null });

    await expect(preparePhotoForAiImport(new File(["img"], "pin.jpg"))).rejects.toThrow(
      "Could not prepare the photo.",
    );
  });

  it("throws when jpeg encoding fails", async () => {
    vi.stubGlobal(
      "createImageBitmap",
      vi.fn(async () => ({ width: 10, height: 10, close: vi.fn() })),
    );
    stubCanvas({ blob: null });

    await expect(preparePhotoForAiImport(new File(["img"], "pin.jpg"))).rejects.toThrow(
      "Could not encode the photo.",
    );
  });
});
