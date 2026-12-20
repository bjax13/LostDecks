const GENERIC_CALLABLE_MESSAGE = "Something went wrong. Please try again.";

type CallableLikeError = {
  code?: string;
  message?: string;
  details?: unknown;
};

function trimMessage(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/**
 * User-facing message for Firebase callable failures (HttpsError and client wrappers).
 */
export function getCallableErrorMessage(
  error: unknown,
  fallback = GENERIC_CALLABLE_MESSAGE,
): string {
  if (!error || typeof error !== "object") {
    return fallback;
  }

  const err = error as CallableLikeError;
  const details = trimMessage(err.details);
  if (details) {
    return details;
  }

  const message = trimMessage(err.message);
  if (message && !message.startsWith("Firebase:")) {
    return message;
  }

  return fallback;
}
