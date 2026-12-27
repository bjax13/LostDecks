import { beforeEach, describe, expect, it } from "vitest";
import {
  clearDiscordLinkToken,
  consumeDiscordLinkTokenFromUrl,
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

  it("consumeDiscordLinkTokenFromUrl ignores other routes", () => {
    const token = "c".repeat(64);
    window.history.replaceState({}, "", `/matches?token=${token}`);
    consumeDiscordLinkTokenFromUrl();
    expect(readDiscordLinkToken()).toBe("");
    expect(window.location.search).toContain("token=");
  });

  it("consumeDiscordLinkTokenFromUrl strips query and stores token", () => {
    const token = "d".repeat(64);
    window.history.replaceState({}, "", `/discord/link?token=${token}&foo=bar`);
    consumeDiscordLinkTokenFromUrl();
    expect(readDiscordLinkToken()).toBe(token);
    expect(window.location.pathname).toBe("/discord/link");
    expect(window.location.search).toBe("?foo=bar");
    expect(window.location.href).not.toContain(token);
  });

  it("ignores empty tokens on persist", () => {
    persistDiscordLinkToken("");
    expect(sessionStorage.getItem(DISCORD_LINK_TOKEN_STORAGE_KEY)).toBeNull();
    persistDiscordLinkToken("   ");
    expect(sessionStorage.getItem(DISCORD_LINK_TOKEN_STORAGE_KEY)).toBeNull();
  });
});
