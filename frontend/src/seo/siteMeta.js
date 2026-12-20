import { SITE_NAME, SITE_URL } from "../brand.js";

export const DEFAULT_TITLE = SITE_NAME;

export const DEFAULT_DESCRIPTION =
  "Track your Lost Tales Story Deck cards and ChasmFriends pins, and find collectors to trade with.";

export const DEFAULT_OG_IMAGE = `${SITE_URL}/og-image.png`;

export function absoluteUrl(pathname) {
  if (typeof pathname !== "string" || !pathname.startsWith("/")) {
    return SITE_URL;
  }
  return `${SITE_URL}${pathname}`;
}
