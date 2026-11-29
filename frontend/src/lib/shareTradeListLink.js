import { SITE_NAME } from "../brand.js";
import { CopyToClipboardError, copyTextToClipboard } from "./copyToClipboard.js";

function buildShareData(url) {
  return {
    title: `${SITE_NAME} trade list`,
    text: `My trade list on ${SITE_NAME}`,
    url,
  };
}

function canUseNativeShare(shareData) {
  if (typeof navigator.share !== "function") {
    return false;
  }
  if (typeof navigator.canShare === "function") {
    try {
      return navigator.canShare(shareData);
    } catch {
      return false;
    }
  }
  return true;
}

/**
 * Opens the native share sheet when available; otherwise copies the URL to the clipboard.
 * @returns {Promise<"native" | "copy">} How the link was shared
 */
export async function shareTradeListLink(url) {
  const shareData = buildShareData(url);

  if (canUseNativeShare(shareData)) {
    try {
      await navigator.share(shareData);
      return "native";
    } catch (err) {
      if (err?.name === "AbortError") {
        throw err;
      }
    }
  }

  try {
    await copyTextToClipboard(url);
    return "copy";
  } catch (err) {
    if (err instanceof CopyToClipboardError) {
      const copyErr = new CopyToClipboardError(url);
      throw copyErr;
    }
    throw err;
  }
}
