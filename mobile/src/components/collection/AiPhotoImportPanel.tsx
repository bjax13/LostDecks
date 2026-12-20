import * as ImagePicker from "expo-image-picker";
import { useMemo, useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import {
  AI_PHOTO_IMPORT_ESTIMATED_COST,
  AI_PHOTO_IMPORT_ITEMS_ADJUSTED,
  AI_PHOTO_IMPORT_ITEMS_CONFIRMED,
  AI_PHOTO_IMPORT_ITEMS_FOUND,
  AI_PHOTO_IMPORT_PHOTOS_SENT,
} from "@/src/analytics/events";
import { captureEvent, useAiPhotoImportEnabled } from "@/src/analytics/posthog";
import {
  mapImportIssuesToRowIds,
  mergeDraftRowsForImport,
} from "@/src/collection/aiPhotoImportDraft";
import {
  type AiPhotoDraftRow,
  type AiPhotoImportStatus,
  buildAiPhotoDraftRow,
  candidateSkuIdsForRow,
  formatMatchConfidence,
  permissionDeniedMessage,
  resolveAnalyzeDraftOutcome,
  summarizeCatalogLabel,
} from "@/src/collection/aiPhotoImportFlow";
import {
  callableImagesPayload,
  preparePhotoUriForAiImport,
} from "@/src/collection/aiPhotoImportImage";
import { matchExtractionsToCatalog } from "@/src/collection/aiPhotoImportMatcher";
import { analyzeCollectionPhotos } from "@/src/collection/analyzeCollectionPhotos";
import { applyBulkCollectionUpdate, isPinSkuId } from "@/src/collection/bulkImport";
import { ErrorBanner } from "@/src/components/ErrorBanner";
import { PinThumbnail } from "@/src/components/PinThumbnail";
import { QuantityStepper } from "@/src/components/QuantityStepper";
import { AppText } from "@/src/components/ui/AppText";
import { PrimaryButton } from "@/src/components/ui/PrimaryButton";
import { getCallableErrorMessage } from "@/src/lib/callableErrorMessage";
import { getUserFacingError } from "@/src/lib/userFacingError";
import { colors, spacing } from "@/src/theme/colors";

type CollectionEntry = { id: string; skuId?: string; quantity?: number };

export type AiPhotoImportPanelProps = {
  ownerUid: string | undefined;
  existingEntries: CollectionEntry[];
  disabled?: boolean;
  onImportComplete?: () => void;
};

export function AiPhotoImportPanel({
  ownerUid,
  existingEntries,
  disabled = false,
  onImportComplete,
}: AiPhotoImportPanelProps) {
  const featureEnabled = useAiPhotoImportEnabled();
  const [status, setStatus] = useState<AiPhotoImportStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [draftRows, setDraftRows] = useState<AiPhotoDraftRow[]>([]);
  const [importReport, setImportReport] = useState<{
    created: number;
    updated: number;
    deleted: number;
  } | null>(null);
  const [importIssues, setImportIssues] = useState<
    Array<{ line: string | number; message: string }>
  >([]);
  const [estimatedCost, setEstimatedCost] = useState<number | null>(null);

  const activeRows = useMemo(() => draftRows.filter((row) => !row.removed), [draftRows]);

  if (!featureEnabled) {
    return (
      <View style={styles.block}>
        <AppText variant="body">AI photo import is not available right now.</AppText>
      </View>
    );
  }

  const actionsDisabled =
    !ownerUid || disabled || status === "analyzing" || status === "confirming";

  const updateRow = (rowId: string, patch: Partial<AiPhotoDraftRow>) => {
    setDraftRows((current) => {
      const next = current.map((row) => (row.id === rowId ? { ...row, ...patch } : row));
      if (!next.some((row) => !row.removed)) {
        setError(null);
      }
      return next;
    });
  };

  const pickImages = async (useCamera: boolean) => {
    if (!ownerUid || actionsDisabled) {
      return;
    }
    const hadActiveReview = activeRows.length > 0;
    setError(null);
    setImportReport(null);

    const permission = useCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError(permissionDeniedMessage(useCamera));
      return;
    }

    const result = useCamera
      ? await ImagePicker.launchCameraAsync({ quality: 1 })
      : await ImagePicker.launchImageLibraryAsync({
          allowsMultipleSelection: true,
          selectionLimit: 6,
          quality: 1,
        });
    if (result.canceled || !result.assets?.length) {
      return;
    }

    setStatus("analyzing");
    try {
      const photos = await Promise.all(
        result.assets.slice(0, 6).map((asset) => preparePhotoUriForAiImport(asset.uri)),
      );
      const response = await analyzeCollectionPhotos(callableImagesPayload(photos));
      const matches = matchExtractionsToCatalog(response.extractions ?? []);
      const rows = matches.map((match: (typeof matches)[number], index: number) =>
        buildAiPhotoDraftRow(match, `draft-${index}`),
      );
      setEstimatedCost(
        typeof response.meta?.estimatedCostUsd === "number" ? response.meta.estimatedCostUsd : null,
      );

      const outcome = resolveAnalyzeDraftOutcome(rows, hadActiveReview);
      if (outcome.kind === "empty") {
        setStatus("empty");
        setDraftRows([]);
      } else if (outcome.kind === "empty-unchanged") {
        setStatus("review");
        setError(
          "No collectibles were detected in those photos. Your current review is unchanged.",
        );
      } else {
        setImportIssues([]);
        setDraftRows(outcome.rows);
        setStatus("review");
      }

      const photoCount = photos.length;
      captureEvent(AI_PHOTO_IMPORT_PHOTOS_SENT, {
        photoCount,
        estimatedCostUsd: response.meta?.estimatedCostUsd ?? null,
      });
      captureEvent(AI_PHOTO_IMPORT_ITEMS_FOUND, {
        itemCount: rows.length,
        photoCount,
      });
      if (response.meta?.estimatedCostUsd != null) {
        captureEvent(AI_PHOTO_IMPORT_ESTIMATED_COST, {
          estimatedCostUsd: response.meta.estimatedCostUsd,
          photoCount,
        });
      }
    } catch (err) {
      console.error("AI photo import failed", err);
      const callableMessage = getCallableErrorMessage(err, "");
      setError(
        callableMessage ||
          getUserFacingError(
            err,
            "Could not analyze the photos. Check your connection and try again.",
          ),
      );
      setStatus(hadActiveReview ? "review" : "idle");
    }
  };

  const confirmImport = async () => {
    if (!ownerUid || !activeRows.length || !activeRows.every((row) => row.skuId)) {
      return;
    }
    setStatus("confirming");
    setError(null);
    setImportIssues([]);
    try {
      const mergedRows = mergeDraftRowsForImport(activeRows);
      const result = await applyBulkCollectionUpdate({
        ownerUid,
        rows: mergedRows,
        existingEntries,
        allowPins: true,
      });

      const issues = result.issues ?? [];
      if (issues.length > 0) {
        const issueByRowId = mapImportIssuesToRowIds(issues, mergedRows);
        setDraftRows((current) =>
          current.map((row) => ({
            ...row,
            issueMessage: issueByRowId.get(row.id) ?? row.issueMessage ?? null,
          })),
        );
        setImportIssues(issues);
        if (result.created || result.updated || result.deleted) {
          setImportReport({
            created: result.created,
            updated: result.updated,
            deleted: result.deleted,
          });
        }
        setStatus("review");
        setError("Some rows could not be imported. Fix the items below and confirm again.");
        return;
      }

      setImportReport({
        created: result.created,
        updated: result.updated,
        deleted: result.deleted,
      });

      const correctedCount = activeRows.filter(
        (row) => row.skuId.trim().toUpperCase() !== row.sourceSkuId.trim().toUpperCase(),
      ).length;
      const removedCount = draftRows.filter((row) => row.removed).length;
      captureEvent(AI_PHOTO_IMPORT_ITEMS_ADJUSTED, { correctedCount, removedCount });
      captureEvent(AI_PHOTO_IMPORT_ITEMS_CONFIRMED, {
        confirmedCount: mergedRows.length,
        created: result.created,
        updated: result.updated,
        deleted: result.deleted,
        estimatedCostUsd: estimatedCost,
      });

      setStatus("done");
      setDraftRows([]);
      setImportIssues([]);
    } catch (err) {
      const callableMessage = getCallableErrorMessage(err, "");
      setError(callableMessage || getUserFacingError(err, "Could not import items."));
      setStatus("review");
    }
  };

  return (
    <View style={styles.block}>
      <AppText variant="title">AI photo import</AppText>
      <AppText variant="body">
        Take a picture or choose up to six photos of Story Deck cards or Brandon Sanderson enamel
        pins. We send compressed JPEGs to the same Cloud Function as the web stash importer, then
        let you review matches before saving to your collection.
      </AppText>

      {!ownerUid ? (
        <AppText variant="body">Sign in to use AI photo import.</AppText>
      ) : (
        <View style={styles.actions}>
          <PrimaryButton
            testID="ai-photo-import-camera"
            title={status === "analyzing" ? "Analyzing photos…" : "Take photo"}
            loading={status === "analyzing"}
            disabled={actionsDisabled}
            onPress={() => void pickImages(true)}
          />
          <PrimaryButton
            testID="ai-photo-import-library"
            title="Choose from library"
            variant="ghost"
            loading={status === "analyzing"}
            disabled={actionsDisabled}
            onPress={() => void pickImages(false)}
          />
        </View>
      )}

      {status === "empty" ? (
        <AppText variant="body" accessibilityRole="text">
          No collectibles were detected in those photos. Try a closer shot with less glare.
        </AppText>
      ) : null}

      {estimatedCost != null ? (
        <AppText variant="caption">Estimated vision cost: ${estimatedCost.toFixed(4)}</AppText>
      ) : null}

      {activeRows.length > 0 ? (
        <View accessibilityLiveRegion="polite">
          <AppText variant="label">Review matches</AppText>
          <AppText variant="caption">
            Pick a catalog SKU, adjust quantity and notes. Nothing is saved until you confirm.
          </AppText>
          {activeRows.map((row) => (
            <View
              key={row.id}
              style={[styles.rowCard, row.issueMessage ? styles.rowCardIssue : null]}
            >
              <View style={styles.rowHeader}>
                {isPinSkuId(row.skuId) ? (
                  <PinThumbnail pinId={row.skuId} name={row.extractionLabel} size={56} />
                ) : null}
                <View style={styles.rowHeaderText}>
                  <AppText variant="body">{row.extractionLabel}</AppText>
                  <AppText variant="caption">
                    Match {formatMatchConfidence(row.matchConfidence)}
                  </AppText>
                </View>
              </View>

              <AppText variant="caption">Catalog SKU</AppText>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.candidateScroll}
              >
                {candidateSkuIdsForRow(row).map((skuId) => (
                  <Pressable
                    key={`${row.id}-${skuId}`}
                    accessibilityRole="button"
                    accessibilityLabel={`SKU ${summarizeCatalogLabel(skuId)}`}
                    accessibilityState={{ selected: row.skuId === skuId }}
                    disabled={actionsDisabled}
                    onPress={() => updateRow(row.id, { skuId })}
                    style={[
                      styles.candidateChip,
                      row.skuId === skuId ? styles.candidateChipSelected : null,
                    ]}
                  >
                    <AppText variant="caption" numberOfLines={2}>
                      {summarizeCatalogLabel(skuId)}
                    </AppText>
                  </Pressable>
                ))}
              </ScrollView>

              <TextInput
                style={styles.input}
                value={row.skuId}
                editable={!actionsDisabled}
                onChangeText={(skuId) => updateRow(row.id, { skuId: skuId.toUpperCase() })}
                autoCapitalize="characters"
                placeholder="SKU id"
                placeholderTextColor={colors.textSubtle}
                accessibilityLabel={`SKU for ${row.extractionLabel}`}
              />

              <AppText variant="caption">Quantity</AppText>
              <QuantityStepper
                quantity={row.quantity}
                disabled={actionsDisabled}
                onDecrement={() => updateRow(row.id, { quantity: Math.max(1, row.quantity - 1) })}
                onIncrement={() => updateRow(row.id, { quantity: row.quantity + 1 })}
              />

              <TextInput
                style={styles.input}
                value={row.notes}
                editable={!actionsDisabled}
                onChangeText={(notes) => updateRow(row.id, { notes })}
                placeholder="Notes (optional)"
                placeholderTextColor={colors.textSubtle}
                accessibilityLabel={`Notes for ${row.extractionLabel}`}
              />

              {row.issueMessage ? (
                <AppText variant="caption" style={styles.issueText}>
                  {row.issueMessage}
                </AppText>
              ) : null}

              <PrimaryButton
                title="Remove"
                variant="ghost"
                disabled={actionsDisabled}
                onPress={() => updateRow(row.id, { removed: true })}
              />
            </View>
          ))}

          <PrimaryButton
            testID="ai-photo-import-confirm"
            title={status === "confirming" ? "Importing…" : "Confirm import"}
            loading={status === "confirming"}
            disabled={actionsDisabled || !activeRows.every((row) => row.skuId)}
            onPress={() => void confirmImport()}
          />
        </View>
      ) : null}

      {importIssues.length > 0 ? (
        <View>
          <AppText variant="label">Some rows were skipped</AppText>
          {importIssues.map((issue) => (
            <AppText key={`${issue.line}-${issue.message}`} variant="caption">
              {issue.line === "?" ? "Row" : `Line ${issue.line}`}: {issue.message}
            </AppText>
          ))}
        </View>
      ) : null}

      {importReport && importIssues.length === 0 && status === "done" ? (
        <View accessibilityRole="text">
          <AppText variant="subtitle">AI import complete</AppText>
          <AppText variant="body">
            {importReport.created} new, {importReport.updated} updated, {importReport.deleted}{" "}
            removed.
          </AppText>
          {onImportComplete ? (
            <PrimaryButton title="Back to stash" onPress={onImportComplete} />
          ) : null}
        </View>
      ) : null}

      {error ? (
        <View style={styles.errorBlock}>
          <ErrorBanner message={error} onDismiss={() => setError(null)} />
          {error.includes("Settings") ? (
            <PrimaryButton
              title="Open Settings"
              variant="ghost"
              onPress={() => void Linking.openSettings()}
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: spacing.md },
  actions: { gap: spacing.sm },
  rowCard: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: spacing.sm,
    gap: spacing.xs,
    backgroundColor: colors.surface,
  },
  rowCardIssue: {
    borderColor: colors.danger,
  },
  rowHeader: {
    flexDirection: "row",
    gap: spacing.sm,
    alignItems: "center",
  },
  rowHeaderText: { flex: 1, gap: 2 },
  candidateScroll: { maxHeight: 72 },
  candidateChip: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    marginRight: spacing.xs,
    maxWidth: 220,
    backgroundColor: colors.surfaceElevated,
  },
  candidateChipSelected: {
    borderColor: colors.accent,
    backgroundColor: colors.accentMuted,
  },
  input: {
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    color: colors.text,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  issueText: { color: colors.danger },
  errorBlock: { gap: spacing.xs },
});
