import { httpsCallable } from "firebase/functions";
import { functions } from "../lib/firebase";

export type AnalyzeCollectionPhotosResponse = {
  extractions?: Record<string, unknown>[];
  meta?: {
    imageCount?: number;
    itemCount?: number;
    estimatedCostUsd?: number | null;
    model?: string | null;
  };
};

export function parseAnalyzeCollectionPhotosResponse(
  data: unknown,
): AnalyzeCollectionPhotosResponse {
  if (!data || typeof data !== "object") {
    return { extractions: [], meta: {} };
  }
  const record = data as Record<string, unknown>;
  const extractions = Array.isArray(record.extractions)
    ? record.extractions.filter((item) => item && typeof item === "object")
    : [];
  const meta =
    record.meta && typeof record.meta === "object"
      ? (record.meta as AnalyzeCollectionPhotosResponse["meta"])
      : {};
  return { extractions, meta };
}

export async function analyzeCollectionPhotos(
  images: { mimeType: string; dataBase64: string }[],
): Promise<AnalyzeCollectionPhotosResponse> {
  if (!functions) {
    throw new Error("Cloud Functions are not configured.");
  }
  const callable = httpsCallable(functions, "analyzeCollectionPhotos", { timeout: 120_000 });
  const response = await callable({ images });
  return parseAnalyzeCollectionPhotosResponse(response.data);
}
