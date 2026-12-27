export const DISCORD_LINK_TOKEN_STORAGE_KEY = "shardstash.discordLinkToken";

export function readDiscordLinkToken() {
  if (typeof sessionStorage === "undefined") {
    return "";
  }
  return sessionStorage.getItem(DISCORD_LINK_TOKEN_STORAGE_KEY)?.trim() ?? "";
}

export function persistDiscordLinkToken(token) {
  const trimmed = typeof token === "string" ? token.trim() : "";
  if (!trimmed || typeof sessionStorage === "undefined") {
    return;
  }
  sessionStorage.setItem(DISCORD_LINK_TOKEN_STORAGE_KEY, trimmed);
}

export function clearDiscordLinkToken() {
  if (typeof sessionStorage === "undefined") {
    return;
  }
  sessionStorage.removeItem(DISCORD_LINK_TOKEN_STORAGE_KEY);
}
