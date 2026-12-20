import { getSkuRecord } from "../data/collectibles";
import type { matchExtractionsToCatalog } from "./aiPhotoImportMatcher";

export type CatalogCandidate = {
  skuId: string;
  score: number;
  reason: string;
};

export type AiPhotoDraftRow = {
  id: string;
  skuId: string;
  sourceSkuId: string;
  quantity: number;
  notes: string;
  matchConfidence: number;
  visionConfidence: number;
  candidates: CatalogCandidate[];
  extractionLabel: string;
  removed: boolean;
  issueMessage?: string | null;
};

export type AiPhotoImportStatus = "idle" | "empty" | "analyzing" | "review" | "confirming" | "done";

export function formatMatchConfidence(value: number | undefined): string {
  if (!Number.isFinite(value)) {
    return "—";
  }
  return `${Math.round((value as number) * 100)}%`;
}

export function summarizeCatalogLabel(skuId: string): string {
  const record = getSkuRecord(skuId);
  if (!record) {
    return skuId;
  }
  const finish = record.finish ? ` (${record.finish})` : "";
  const name = record.card?.displayName ?? record.cardId;
  return `${name}${finish} — ${record.skuId}`;
}

type MatchRow = ReturnType<typeof matchExtractionsToCatalog>[number];

export function buildAiPhotoDraftRow(match: MatchRow, id: string): AiPhotoDraftRow {
  const skuId = match.skuId ?? "";
  const extraction = match.extraction as { name?: string; confidence?: number } | undefined;
  return {
    id,
    skuId,
    sourceSkuId: skuId,
    quantity: 1,
    notes: "",
    matchConfidence: match.matchConfidence ?? 0,
    visionConfidence: typeof extraction?.confidence === "number" ? extraction.confidence : 0,
    candidates: (match.candidates ?? []).map((candidate: CatalogCandidate) => ({
      skuId: candidate.skuId,
      score: candidate.score,
      reason: candidate.reason,
    })),
    extractionLabel: extraction?.name ?? "Unknown item",
    removed: false,
  };
}

export function candidateSkuIdsForRow(row: AiPhotoDraftRow): string[] {
  return [...new Set([...row.candidates.map((candidate) => candidate.skuId), row.skuId])].filter(
    Boolean,
  );
}

export type AnalyzeDraftOutcome =
  | { kind: "review"; rows: AiPhotoDraftRow[] }
  | { kind: "empty" }
  | { kind: "empty-unchanged" };

/**
 * Decide UI state after vision returns matches (mirrors web stash importer).
 */
export function resolveAnalyzeDraftOutcome(
  rows: AiPhotoDraftRow[],
  hadActiveReview: boolean,
): AnalyzeDraftOutcome {
  if (rows.length === 0) {
    return hadActiveReview ? { kind: "empty-unchanged" } : { kind: "empty" };
  }
  return { kind: "review", rows };
}

export function permissionDeniedMessage(useCamera: boolean): string {
  return useCamera
    ? "Camera access is required to photograph your collection. Enable it in Settings and try again."
    : "Photo library access is required to choose pictures. Enable it in Settings and try again.";
}
