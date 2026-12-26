/** Mirrors Firestore listener logic: only a non-cache read confirms server sync. */
export function serverConfirmedAfterFirestoreRead(
  previousServerConfirmed: boolean,
  metadata: { fromCache?: boolean } | undefined,
): boolean {
  const fromServer = metadata?.fromCache === false;
  return fromServer ? true : previousServerConfirmed;
}
