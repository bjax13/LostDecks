import { FlashList } from "@shopify/flash-list";
import { router } from "expo-router";
import { useMemo } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { CollectibleRow } from "@/src/components/CollectibleRow";
import { PrimaryButton } from "@/src/components/ui/PrimaryButton";
import { useAuth } from "@/src/contexts/AuthContext";
import { getCollectibleRecord, getSkuRecord } from "@/src/data/collectibles";
import { resolveCollectionEntrySkuId } from "@/src/lib/collectionEntrySku";
import { normalizeTradeFlag } from "@/src/lib/tradeFlag";
import { useOwnedBySku } from "@/src/hooks/useOwnedBySku";
import { useUserCollection } from "@/src/hooks/useUserCollection";
import { colors, spacing } from "@/src/theme/colors";
import { AppText } from "@/src/components/ui/AppText";
import type { CollectionEntry } from "@/src/types/collection";

type StashRow = {
  entry: CollectionEntry;
  collectibleId: string;
  owned: number;
  tradeFlag: string | null;
};

function buildStashRows(entries: CollectionEntry[]): StashRow[] {
  const byCollectible = new Map<string, StashRow>();

  for (const entry of entries) {
    const skuId = resolveCollectionEntrySkuId(entry);
    if (!skuId) continue;
    const sku = getSkuRecord(skuId);
    const collectible = sku?.card ?? getCollectibleRecord(entry.cardId ?? skuId);
    const collectibleId = collectible?.id ?? entry.cardId ?? skuId;
    const existing = byCollectible.get(collectibleId);
    const owned = entry.quantity ?? 0;
    const flag = normalizeTradeFlag(entry.tradeFlag);
    if (!existing) {
      byCollectible.set(collectibleId, {
        entry,
        collectibleId,
        owned,
        tradeFlag: flag,
      });
    } else {
      existing.owned += owned;
      if (flag === "iso") existing.tradeFlag = "iso";
      else if (flag && !existing.tradeFlag) existing.tradeFlag = flag;
    }
  }

  return Array.from(byCollectible.values()).sort((a, b) => a.collectibleId.localeCompare(b.collectibleId));
}

export default function CollectionScreen() {
  const { user, loading: authLoading } = useAuth();
  const { entries, status, error } = useUserCollection(user?.uid);
  const { tradeFlagBySkuId } = useOwnedBySku(entries);

  const rows = useMemo(() => buildStashRows(entries), [entries]);

  if (authLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  if (!user) {
    return (
      <View style={styles.centered}>
        <AppText variant="subtitle" style={styles.centerText}>
          Sign in to manage your stash
        </AppText>
        <AppText variant="caption" style={styles.centerText}>
          Browse the catalog as a guest, then sign in to sync with the same Firestore collection as the web app.
        </AppText>
        <PrimaryButton title="Sign in" onPress={() => router.push("/auth/login")} />
      </View>
    );
  }

  if (status === "loading") {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={colors.accent} />
        <AppText variant="caption">Loading your collection…</AppText>
      </View>
    );
  }

  if (status === "error") {
    return (
      <View style={styles.centered}>
        <AppText variant="subtitle">Could not load collection</AppText>
        <AppText variant="caption">{error?.message ?? "Unknown error"}</AppText>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <FlashList
        data={rows}
        keyExtractor={(row) => row.collectibleId}
        ListHeaderComponent={
          <View style={styles.header}>
            <AppText variant="caption">{rows.length.toLocaleString()} items in your stash</AppText>
          </View>
        }
        renderItem={({ item }) => {
          const collectible = getCollectibleRecord(item.collectibleId);
          if (!collectible) return null;
          return (
            <CollectibleRow
              item={collectible}
              owned={item.owned}
              tradeFlag={item.tradeFlag ?? tradeFlagBySkuId[item.collectibleId]}
              onPress={() =>
                router.push({
                  pathname: "/collectible/[id]",
                  params: { id: item.collectibleId },
                })
              }
            />
          );
        }}
        ListEmptyComponent={
          <View style={styles.centered}>
            <AppText variant="subtitle">Your stash is empty</AppText>
            <AppText variant="caption">Browse collectibles and tap + on an item to add it.</AppText>
            <PrimaryButton title="Browse catalog" onPress={() => router.push("/(tabs)")} />
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: { padding: spacing.md },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.lg,
    gap: spacing.md,
    backgroundColor: colors.background,
  },
  centerText: { textAlign: "center" },
});