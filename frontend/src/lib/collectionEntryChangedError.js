/** Thrown when a collection write loses to a concurrent edit. */
export class CollectionEntryChangedError extends Error {
  constructor(message = "This item changed. Review it and try again.") {
    super(message);
    this.name = "CollectionEntryChangedError";
    this.code = "concurrent-edit";
  }
}

/** User-facing message when Firestore denies a write (e.g. doc deleted). */
export function formatCollectionWriteDeniedError(error) {
  const code = error?.code ?? "";
  if (code === "permission-denied" || code === "not-found") {
    return "This item is no longer in your collection or could not be updated.";
  }
  return null;
}
