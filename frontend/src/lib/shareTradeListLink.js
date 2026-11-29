import { SITE_NAME } from "../brand.js";
import { copyTextToClipboard } from "./copyToClipboard.js";

/**
 * Opens the native share sheet when available; otherwise copies the URL to the clipboard.
 * @returns {Promise<"native" | "copy">} How the link was shared
 */
export async function shareTradeListLink(url) {
  const shareData = {
    title: `${SITE_NAME} trade list`,
    text: `My trade list on ${SITE_NAME}`,
    url,
  };

  if (typeof navigator.share === "function") {
    try {
      await navigator.share(shareData);
      return "native";
    } catch (err) {
      if (err?.name === "AbortError") {
        throw err;
      }
    }
  }

  await copyTextToClipboard(url);
  return "copy";
}
