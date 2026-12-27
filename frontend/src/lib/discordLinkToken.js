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

/** Persist token and remove it from the address bar before analytics or routing. */
export function consumeDiscordLinkTokenFromUrl() {
  if (typeof window === "undefined" || !window.location) {
    return;
  }
  const { pathname } = window.location;
  if (pathname !== "/discord/link" && !pathname.startsWith("/discord/link/")) {
    return;
  }
  const params = new URLSearchParams(window.location.search);
  const token = params.get("token")?.trim() ?? "";
  if (!token) {
    return;
  }
  persistDiscordLinkToken(token);
  params.delete("token");
  const search = params.toString();
  const next = `${window.location.pathname}${search ? `?${search}` : ""}${window.location.hash}`;
  window.history.replaceState(window.history.state, "", next);
}
