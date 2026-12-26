import { FlashList } from "@shopify/flash-list";
import { router } from "expo-router";
import { useCallback, useState } from "react";
import { FlatList, Platform, RefreshControl, StyleSheet, View } from "react-native";
import { BrowseFilters } from "@/src/components/BrowseFilters";
import { CollectibleRow } from "@/src/components/CollectibleRow";
import { SearchField } from "@/src/components/SearchField";
import { AppText } from "@/src/components/ui/AppText";
import { useAuth } from "@/src/contexts/AuthContext";
import { getSkuIdsForCollectible } from "@/src/data/collectibles";
import { useCollectiblesExplorer } from "@/src/hooks/useCollectiblesExplorer";
import { useOwnedBySku } from "@/src/hooks/useOwnedBySku";
import { useUserCollection } from "@/src/hooks/useUserCollection";
import { colors, spacing } from "@/src/theme/colors";

export default function BrowseScreen() {
  const { user } = useAuth();
  const {
    entries,
    status: collectionStatus,
    serverConfirmed,
    reload: reloadCollection,
  } = useUserCollection(user?.uid);
  const [refreshing, setRefreshing] = useState(false);
  const { ownedBySkuId, tradeFlagBySkuId } = useOwnedBySku(entries);
  const explorer = useCollectiblesExplorer({ tradeFlagBySkuId });

  const listHeader = (
    <View style={styles.header}>
      <SearchField
        value={explorer.searchTerm}
        onChangeText={explorer.setSearchTerm}
        placeholder="Search collectibles"
      />
      <BrowseFilters
        categoryFilter={explorer.categoryFilter}
        setCategoryFilter={explorer.setCategoryFilter}
        storyFilter={explorer.storyFilter}
        setStoryFilter={explorer.setStoryFilter}
        stories={explorer.stories}
        subCategoryDisabled={explorer.subCategoryDisabled}
        rarityFilter={explorer.rarityFilter}
        setRarityFilter={explorer.setRarityFilter}
        rarityOptions={explorer.rarityOptions}
        isPinSubCategory={explorer.isPinSubCategory}
        tradeStatusFilter={explorer.tradeStatusFilter}
        setTradeStatusFilter={explorer.setTradeStatusFilter}
        sortField={explorer.sortField}
        setSortField={explorer.setSortField}
        sortDirection={explorer.sortDirection}
        setSortDirection={explorer.setSortDirection}
        onReset={explorer.resetFilters}
      />
      <AppText variant="caption" style={styles.meta}>
        {explorer.collectibles.length.toLocaleString()} of{" "}
        {explorer.totalCollectibles.toLocaleString()} items
        {user ? "" : " · sign in to track your stash"}
        {user && !serverConfirmed ? " · offline cache" : ""}
      </AppText>
    </View>
  );

  const listExtraData = `${explorer.searchTerm}|${explorer.categoryFilter}|${explorer.storyFilter}|${explorer.rarityFilter}|${explorer.tradeStatusFilter}|${explorer.collectibles.length}`;

  const renderItem = ({ item }: { item: (typeof explorer.collectibles)[number] }) => {
    const skuIds = getSkuIdsForCollectible(item.id);
    const owned = skuIds.reduce((sum, sku) => sum + (ownedBySkuId[sku] ?? 0), 0);
    const flag =
      skuIds.map((sku) => tradeFlagBySkuId[sku]).find((f) => f === "iso" || f === "uft") ?? null;
    return (
      <CollectibleRow
        item={item}
        owned={user ? owned : undefined}
        tradeFlag={user ? flag : undefined}
        onPress={() => router.push({ pathname: "/collectible/[id]", params: { id: item.id } })}
      />
    );
  };

  const listEmpty = (
    <View style={styles.empty}>
      <AppText variant="subtitle">No matches</AppText>
      <AppText variant="caption">Try clearing filters or adjusting your search.</AppText>
    </View>
  );

  const onRefresh = useCallback(async () => {
    if (!user) {
      return;
    }
    setRefreshing(true);
    try {
      await reloadCollection();
    } finally {
      setRefreshing(false);
    }
  }, [reloadCollection, user]);

  const refreshControl = (
    <RefreshControl
      refreshing={refreshing || (collectionStatus === "loading" && Boolean(user))}
      tintColor={colors.accent}
      onRefresh={() => void onRefresh()}
      enabled={Boolean(user)}
    />
  );

  return (
    <View style={styles.screen}>
      {Platform.OS === "web" ? (
        <FlatList
          data={explorer.collectibles}
          extraData={listExtraData}
          keyExtractor={(item) => item.id}
          style={styles.list}
          contentContainerStyle={styles.listContent}
          ListHeaderComponent={listHeader}
          refreshControl={refreshControl}
          renderItem={renderItem}
          ListEmptyComponent={listEmpty}
        />
      ) : (
        <FlashList
          data={explorer.collectibles}
          extraData={listExtraData}
          keyExtractor={(item) => item.id}
          ListHeaderComponent={listHeader}
          refreshControl={refreshControl}
          renderItem={renderItem}
          ListEmptyComponent={listEmpty}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  list: { flex: 1 },
  listContent: { flexGrow: 1, backgroundColor: colors.background },
  header: { paddingTop: spacing.sm, gap: spacing.xs },
  meta: { paddingHorizontal: spacing.md, paddingBottom: spacing.sm },
  empty: { padding: spacing.xl, alignItems: "center", gap: spacing.sm },
});
