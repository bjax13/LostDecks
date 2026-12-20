export function shareUpdatedAtToDate(value: unknown): Date | null {
  if (
    value &&
    typeof value === "object" &&
    typeof (value as { toDate?: () => Date }).toDate === "function"
  ) {
    return (value as { toDate: () => Date }).toDate();
  }
  if (value instanceof Date) {
    return value;
  }
  if (typeof value === "string" || typeof value === "number") {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
  }
  return null;
}

export function formatShareUpdatedAt(
  value: unknown,
  formatter?: Intl.DateTimeFormat | ((date: Date) => string),
): string | null {
  if (!value) {
    return null;
  }

  const date = shareUpdatedAtToDate(value);
  if (!date || Number.isNaN(date.getTime())) {
    return null;
  }

  if (formatter && typeof formatter === "object" && "format" in formatter) {
    return formatter.format(date);
  }
  if (typeof formatter === "function") {
    return formatter(date);
  }
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(
    date,
  );
}
