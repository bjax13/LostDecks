const GENERIC_MESSAGE = "Something went wrong. Please try again.";

const CODE_MESSAGES: Record<string, string> = {
  "permission-denied": "You do not have permission to do that. Try signing in again.",
  unavailable: "Service is temporarily unavailable. Check your connection and try again.",
  "failed-precondition": "This action is not available right now. Try again in a moment.",
  "not-found": "We could not find that record.",
  "already-exists": "That record already exists.",
  "resource-exhausted": "Too many requests. Please wait a moment and try again.",
  "deadline-exceeded": "The request timed out. Check your connection and try again.",
  cancelled: "Request was cancelled.",
  "functions/unavailable": "Cloud Functions are not available right now.",
  "functions/internal": GENERIC_MESSAGE,
  "functions/permission-denied": "You do not have permission to run this action.",
  "functions/resource-exhausted": "You're doing that too often. Try again in a few seconds.",
};

const CODE_IN_MESSAGE = /(?:FirebaseError:\s*)?(?:code\s*=\s*)?([a-z]+(?:\/[a-z-]+)?|[a-z-]+)/i;

function normalizeCode(error: { code?: unknown; message?: unknown }): string | null {
  if (typeof error.code === "string" && error.code.trim()) {
    return error.code.trim().toLowerCase();
  }
  const message = typeof error.message === "string" ? error.message : "";
  const match = message.match(CODE_IN_MESSAGE);
  if (match?.[1]) {
    return match[1].toLowerCase();
  }
  return null;
}

export function getUserFacingError(error: unknown, fallback = GENERIC_MESSAGE): string {
  if (!error) {
    return "";
  }
  if (typeof error === "string") {
    const trimmed = error.trim();
    if (!trimmed || trimmed.startsWith("Firebase:")) {
      return fallback;
    }
    return trimmed;
  }

  const code = normalizeCode(error as { code?: string; message?: string });
  if (code && CODE_MESSAGES[code]) {
    return CODE_MESSAGES[code];
  }
  if (code?.startsWith("functions/") && CODE_MESSAGES[code]) {
    return CODE_MESSAGES[code];
  }

  const message =
    typeof (error as Error).message === "string" ? (error as Error).message.trim() : "";
  if (
    !message ||
    message.includes("FirebaseError") ||
    message.startsWith("Firebase:") ||
    /firestore\/|auth\/|functions\//i.test(message)
  ) {
    return fallback;
  }
  return message;
}
