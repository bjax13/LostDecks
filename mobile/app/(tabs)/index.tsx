import { FlashList } from "@shopify/flash-list";
import { router } from "expo-router";
import { useMemo } from "react";
import { RefreshControl, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CollectibleRow } from "@/src/components/CollectibleRow";
import { FilterChips } from "@/src/components/FilterChips";
import { SearchField } from "@/src/components/SearchField";
import { categoryLabels } from "@/src/collectibles/constants";
import { getSkuIdsForCollectible } from "@/src/data/collectibles";
import { useAuth } from "@/src/contexts/AuthContext";
import { useCollectiblesExplorer } from "@/src/hooks/useCollectiblesExplorer";
import { useOwnedBySku } from "@/src/hooks/useOwnedBySku";
import { useUserCollection } from "@/src/hooks/useUserCollection";
import { colors, spacing } from "@/src/theme/colors";
import { AppText } from "@/src/components/ui/AppText";

const categoryChips = [
  { value: "all", label: "All" },
  ...Object.entries(categoryLabels).map(([value, label]) => ({ value, label })),
];

export default function BrowseScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { entries, status: collectionStatus } = useUserCollection(user?.uid);
  const { ownedBySkuId, tradeFlagBySkuId } = useOwnedBySku(entries);

  const explorer = useCollectiblesExplorer({ tradeFlagBySkuId });

  const listHeader = useMemo(
    () => (
      <View style={styles.header}>
        <SearchField
          value={explorer.searchTerm}
          onChangeText={explorer.setSearchTerm}
          placeholder="Search collectibles"
        />
        <FilterChips chips={categoryChips} value={explorer.categoryFilter} onChange={explorer.setCategoryFilter} />
        <AppText variant="caption">
          {explorer.collectibles.length.toLocaleString()} of {explorer.totalCollectibles.toLocaleString()} items
          {user ? "" : " · sign in to track your stash"}
        </AppText>
      </View>
    ),
    [explorer, user],
  );

  return (
    <View style={[styles.screen, { paddingBottom: insets.bottom }]}>
      <FlashList
        data={explorer.collectibles}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={listHeader}
        refreshControl={
          <RefreshControl
            refreshing={collectionStatus === "loading" && Boolean(user)}
            tintColor={colors.accent}
            onRefresh={() => {
              /* Firestore listener auto-updates */
            }}
          />
        }
        renderItem={({ item }) => {
          const skuIds = getSkuIdsForCollectible(item.id);
          const owned = skuIds.reduce((sum, sku) => sum + (ownedBySkuId[sku] ?? 0), 0);
          const flag =
            skuIds.map((sku) => tradeFlagBySkuId[sku]).find((f) => f === "iso" || f === "uft") ?? null;

          return (
            <CollectibleRow
              item={item}
              owned={user ? owned : undefined}
              tradeFlag={user ? flag : undefined}
              onPress={() =>
                router.push({
                  pathname: "/collectible/[id]",
                  params: { id: item.id },
                })
              }
            />
          );
        }}
        ListEmptyComponent={
          <View style={styles.empty}>
            <AppText variant="subtitle">No matches</AppText>
            <AppText variant="caption">Try clearing filters or adjusting your search.</AppText>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    gap: spacing.xs,
  },
  empty: {
    padding: spacing.xl,
    alignItems: "center",
    gap: spacing.sm,
  },
});