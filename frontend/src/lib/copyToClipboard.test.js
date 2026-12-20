import { afterEach, describe, expect, it, vi } from "vitest";
import { CopyToClipboardError, copyTextToClipboard } from "./copyToClipboard.js";

describe("copyTextToClipboard", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    Reflect.deleteProperty(globalThis.navigator, "clipboard");
  });

  it("falls back to execCommand when writeText throws", async () => {
    const writeText = vi.fn().mockRejectedValue(new Error("denied"));
    const execCommand = vi.fn().mockReturnValue(true);
    Object.defineProperty(document, "execCommand", {
      configurable: true,
      value: execCommand,
    });
    Object.defineProperty(globalThis.navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });

    await copyTextToClipboard("https://example.com/t/abc");
    expect(writeText).toHaveBeenCalled();
    expect(execCommand).toHaveBeenCalledWith("copy");
  });

  it("throws CopyToClipboardError when every method fails", async () => {
    const writeText = vi.fn().mockRejectedValue(new Error("denied"));
    Object.defineProperty(document, "execCommand", {
      configurable: true,
      value: vi.fn().mockReturnValue(false),
    });
    Object.defineProperty(globalThis.navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });

    await expect(copyTextToClipboard("https://example.com/t/manual")).rejects.toBeInstanceOf(
      CopyToClipboardError,
    );
  });
});
