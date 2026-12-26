import type { CollectibleRecord } from "../types/collectible";

export function collectibleSearchHaystack(collectible: CollectibleRecord): string {
  const raw = collectible.searchTokens;
  if (Array.isArray(raw)) {
    return raw.join(" ").toLowerCase();
  }
  return typeof raw === "string" ? raw.toLowerCase() : "";
}

export function collectibleMatchesSearchTerm(
  collectible: CollectibleRecord,
  term: string,
): boolean {
  const normalized = term.trim().toLowerCase();
  if (!normalized) return true;
  return collectibleSearchHaystack(collectible).includes(normalized);
}
