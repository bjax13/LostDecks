import * as ImagePicker from "expo-image-picker";
import { router, Stack } from "expo-router";
import { useMemo, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { mergeDraftRowsForImport } from "@/src/collection/aiPhotoImportDraft";
import {
  callableImagesPayload,
  preparePhotoUriForAiImport,
} from "@/src/collection/aiPhotoImportImage";
import { matchExtractionsToCatalog } from "@/src/collection/aiPhotoImportMatcher";
import { analyzeCollectionPhotos } from "@/src/collection/analyzeCollectionPhotos";
import { applyBulkCollectionUpdate } from "@/src/collection/bulkImport";
import { ErrorBanner } from "@/src/components/ErrorBanner";
import { QuantityStepper } from "@/src/components/QuantityStepper";
import { AppText } from "@/src/components/ui/AppText";
import { PrimaryButton } from "@/src/components/ui/PrimaryButton";
import { useAuth } from "@/src/contexts/AuthContext";
import { getSkuRecord } from "@/src/data/collectibles";
import { useUserCollection } from "@/src/hooks/useUserCollection";
import { hasFirebaseConfig } from "@/src/lib/firebase";
import { colors, spacing } from "@/src/theme/colors";

type DraftRow = {
  id: string;
  skuId: string;
  quantity: number;
  matchConfidence: number;
  extractionLabel: string;
  removed: boolean;
};

function buildDraftRow(
  match: ReturnType<typeof matchExtractionsToCatalog>[number],
  id: string,
): DraftRow {
  return {
    id,
    skuId: match.skuId ?? "",
    quantity: 1,
    matchConfidence: match.matchConfidence ?? 0,
    extractionLabel: (match.extraction as { name?: string })?.name ?? "Unknown item",
    removed: false,
  };
}

function summarizeCatalogLabel(skuId: string) {
  const record = getSkuRecord(skuId);
  if (!record) return skuId;
  const finish = record.finish ? ` (${record.finish})` : "";
  const name = record.card?.displayName ?? record.cardId;
  return `${name}${finish}`;
}

export default function PhotoImportScreen() {
  const { user, loading: authLoading } = useAuth();
  const { entries } = useUserCollection(user?.uid);
  const [status, setStatus] = useState<"idle" | "analyzing" | "review" | "confirming">("idle");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draftRows, setDraftRows] = useState<DraftRow[]>([]);
  const [estimatedCost, setEstimatedCost] = useState<number | null>(null);

  const activeRows = useMemo(() => draftRows.filter((row) => !row.removed), [draftRows]);

  const pickImages = async (useCamera: boolean) => {
    if (!user?.uid) return;
    setError(null);
    const permission = useCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError("Photo permission is required to import from pictures.");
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
        buildDraftRow(match, `draft-${index}`),
      );
      setEstimatedCost(
        typeof response.meta?.estimatedCostUsd === "number" ? response.meta.estimatedCostUsd : null,
      );
      if (rows.length === 0) {
        setStatus("idle");
        setError("No collectibles were detected in those photos.");
      } else {
        setDraftRows(rows);
        setStatus("review");
      }
    } catch (err) {
      console.error(err);
      setError((err as Error).message || "Could not analyze photos.");
      setStatus("idle");
    }
  };

  const confirmImport = async () => {
    if (!user?.uid || !activeRows.length) return;
    setSaving(true);
    setError(null);
    try {
      const merged = mergeDraftRowsForImport(activeRows);
      await applyBulkCollectionUpdate({
        ownerUid: user.uid,
        rows: merged,
        existingEntries: entries,
        allowPins: true,
      });
      router.back();
    } catch (err) {
      setError((err as Error).message || "Import failed.");
    } finally {
      setSaving(false);
    }
  };

  if (!hasFirebaseConfig) {
    return (
      <View style={styles.page}>
        <Stack.Screen options={{ title: "Photo import" }} />
        <AppText variant="body">Configure Firebase in mobile/.env to use photo import.</AppText>
      </View>
    );
  }

  if (authLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  if (!user) {
    return (
      <View style={styles.page}>
        <Stack.Screen options={{ title: "Photo import" }} />
        <AppText variant="subtitle">Sign in to import from photos</AppText>
        <PrimaryButton title="Sign in" onPress={() => router.push("/auth/login")} />
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Stack.Screen options={{ title: "Photo import" }} />
      <AppText variant="title">AI photo import</AppText>
      <AppText variant="body">
        Take a picture or choose up to six photos of your cards or pins. We send compressed JPEG
        images to the same Cloud Function as the web stash importer, then let you review matches
        before saving to your collection.
      </AppText>
      {error ? <ErrorBanner message={error} onDismiss={() => setError(null)} /> : null}
      {estimatedCost != null ? (
        <AppText variant="caption">Estimated vision cost: ${estimatedCost.toFixed(4)}</AppText>
      ) : null}

      <PrimaryButton
        title="Take photo"
        loading={status === "analyzing"}
        onPress={() => void pickImages(true)}
      />
      <PrimaryButton
        title="Choose from library"
        variant="ghost"
        loading={status === "analyzing"}
        onPress={() => void pickImages(false)}
      />

      {status === "review" ? (
        <>
          <AppText variant="label">Review detected items</AppText>
          {activeRows.map((row) => (
            <View key={row.id} style={styles.rowCard}>
              <AppText variant="body">{row.extractionLabel}</AppText>
              <AppText variant="caption">
                Match {Math.round(row.matchConfidence * 100)}% — {summarizeCatalogLabel(row.skuId)}
              </AppText>
              <TextInput
                style={styles.input}
                value={row.skuId}
                onChangeText={(skuId) =>
                  setDraftRows((current) =>
                    current.map((r) =>
                      r.id === row.id ? { ...r, skuId: skuId.toUpperCase() } : r,
                    ),
                  )
                }
                autoCapitalize="characters"
                placeholder="SKU id"
                placeholderTextColor={colors.textSubtle}
              />
              <QuantityStepper
                quantity={row.quantity}
                onDecrement={() =>
                  setDraftRows((current) =>
                    current.map((r) =>
                      r.id === row.id ? { ...r, quantity: Math.max(1, r.quantity - 1) } : r,
                    ),
                  )
                }
                onIncrement={() =>
                  setDraftRows((current) =>
                    current.map((r) => (r.id === row.id ? { ...r, quantity: r.quantity + 1 } : r)),
                  )
                }
              />
              <PrimaryButton
                title="Remove"
                variant="ghost"
                onPress={() =>
                  setDraftRows((current) =>
                    current.map((r) => (r.id === row.id ? { ...r, removed: true } : r)),
                  )
                }
              />
            </View>
          ))}
          <PrimaryButton
            title={saving ? "Saving…" : "Add to stash"}
            loading={saving}
            onPress={() => void confirmImport()}
          />
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: spacing.md, gap: spacing.md, flexGrow: 1 },
  centered: { flex: 1, alignItems: "center", justifyContent: "center" },
  rowCard: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: spacing.sm,
    gap: spacing.xs,
    backgroundColor: colors.surface,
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
});
