export class CopyToClipboardError extends Error {
  constructor(text) {
    super("Clipboard unavailable");
    this.name = "CopyToClipboardError";
    this.text = text;
  }
}

export async function copyTextToClipboard(text) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {
      // Fall back to execCommand when writeText rejects (permissions, gesture, etc.).
    }
  }

  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const copied = document.execCommand("copy");
    document.body.removeChild(textarea);
    if (!copied) {
      throw new CopyToClipboardError(text);
    }
  } catch (err) {
    if (err instanceof CopyToClipboardError) {
      throw err;
    }
    throw new CopyToClipboardError(text);
  }
}
