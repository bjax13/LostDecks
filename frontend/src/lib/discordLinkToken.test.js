import { beforeEach, describe, expect, it } from "vitest";
import {
  clearDiscordLinkToken,
  DISCORD_LINK_TOKEN_STORAGE_KEY,
  persistDiscordLinkToken,
  readDiscordLinkToken,
} from "./discordLinkToken.js";

describe("discordLinkToken", () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it("persists, reads, and clears the link token", () => {
    expect(readDiscordLinkToken()).toBe("");
    persistDiscordLinkToken("tok-1");
    expect(sessionStorage.getItem(DISCORD_LINK_TOKEN_STORAGE_KEY)).toBe("tok-1");
    expect(readDiscordLinkToken()).toBe("tok-1");
    clearDiscordLinkToken();
    expect(readDiscordLinkToken()).toBe("");
  });

  it("trims whitespace when reading", () => {
    persistDiscordLinkToken("  abc  ");
    expect(readDiscordLinkToken()).toBe("abc");
  });

  it("ignores empty tokens on persist", () => {
    persistDiscordLinkToken("");
    expect(sessionStorage.getItem(DISCORD_LINK_TOKEN_STORAGE_KEY)).toBeNull();
    persistDiscordLinkToken("   ");
    expect(sessionStorage.getItem(DISCORD_LINK_TOKEN_STORAGE_KEY)).toBeNull();
  });
});
