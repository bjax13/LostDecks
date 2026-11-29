import { afterEach, describe, expect, it, vi } from "vitest";
import { shareTradeListLink } from "./shareTradeListLink.js";

describe("shareTradeListLink", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    Reflect.deleteProperty(globalThis.navigator, "share");
    Reflect.deleteProperty(globalThis.navigator, "clipboard");
  });

  it("uses the native share sheet when navigator.share succeeds", async () => {
    const shareMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(globalThis.navigator, "share", {
      configurable: true,
      value: shareMock,
    });

    const url = "https://shardstash.web.app/t/abc123?utm_source=share";
    await expect(shareTradeListLink(url)).resolves.toBe("native");
    expect(shareMock).toHaveBeenCalledWith(
      expect.objectContaining({
        url,
        title: expect.stringContaining("ShardStash"),
      }),
    );
  });

  it("falls back to clipboard when navigator.share is unavailable", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(globalThis.navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });

    const url = "https://shardstash.web.app/t/abc123";
    await expect(shareTradeListLink(url)).resolves.toBe("copy");
    expect(writeText).toHaveBeenCalledWith(url);
  });

  it("re-throws AbortError when the user dismisses the native sheet", async () => {
    const shareMock = vi
      .fn()
      .mockRejectedValue(Object.assign(new Error("cancelled"), { name: "AbortError" }));
    Object.defineProperty(globalThis.navigator, "share", {
      configurable: true,
      value: shareMock,
    });

    await expect(shareTradeListLink("https://example.com/t/x")).rejects.toMatchObject({
      name: "AbortError",
    });
  });
});
