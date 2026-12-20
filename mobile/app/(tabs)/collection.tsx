import { FlashList } from "@shopify/flash-list";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Platform,
  RefreshControl,
  StyleSheet,
  View,
} from "react-native";
import { useAiPhotoImportEnabled } from "@/src/analytics/posthog";
import {
  buildStashRowsFromEntries,
  decorateCollectionEntries,
  summarizeRawCollectionEntries,
} from "@/src/collectibles/collectionSummary";
import { CollectibleRow } from "@/src/components/CollectibleRow";
import { CollectionProgress } from "@/src/components/CollectionProgress";
import { ErrorBanner } from "@/src/components/ErrorBanner";
import { FilterChips } from "@/src/components/FilterChips";
import { AppText } from "@/src/components/ui/AppText";
import { ListRowSkeleton } from "@/src/components/ui/ListRowSkeleton";
import { PrimaryButton } from "@/src/components/ui/PrimaryButton";
import { useAuth } from "@/src/contexts/AuthContext";
import { useUserCollection } from "@/src/hooks/useUserCollection";
import { getUserFacingError } from "@/src/lib/userFacingError";
import { colors, spacing } from "@/src/theme/colors";

const tradeChips = [
  { value: "all", label: "All" },
  { value: "iso", label: "ISO" },
  { value: "uft", label: "UFT" },
  { value: "flagged", label: "Flagged" },
];

export default function CollectionScreen() {
  const { user, loading: authLoading } = useAuth();
  const { entries, status, error, serverConfirmed, reload } = useUserCollection(user?.uid);
  const [tradeFilter, setTradeFilter] = useState("all");
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await reload();
    } finally {
      setRefreshing(false);
    }
  };

  const decorated = useMemo(() => decorateCollectionEntries(entries), [entries]);
  const summary = useMemo(() => summarizeRawCollectionEntries(entries), [entries]);

  const rows = useMemo(
    () => buildStashRowsFromEntries(decorated, tradeFilter),
    [decorated, tradeFilter],
  );
  const showPhotoImport = useAiPhotoImportEnabled();

  if (authLoading && Platform.OS !== "web") {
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
        <PrimaryButton title="Sign in" onPress={() => router.push("/auth/login")} />
      </View>
    );
  }

  if (status === "loading" && entries.length === 0) {
    return (
      <View style={styles.screen}>
        <ListRowSkeleton rows={6} />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      {status === "error" ? (
        <ErrorBanner
          message={getUserFacingError(error, "Could not load your stash. Pull to try again.")}
        />
      ) : null}
      {!serverConfirmed && status === "ready" ? (
        <AppText variant="caption" style={styles.offline}>
          Showing cached data — connect to sync with the server.
        </AppText>
      ) : null}
      {Platform.OS === "web" ? (
        <FlatList
          data={rows}
          keyExtractor={(row) => row.id}
          ListHeaderComponent={
            <View style={{ gap: spacing.sm }}>
              <CollectionProgress summary={summary} />
              {showPhotoImport ? (
                <PrimaryButton
                  title="Import from photos"
                  variant="ghost"
                  onPress={() => router.push("/photo-import")}
                />
              ) : null}
              <FilterChips chips={tradeChips} value={tradeFilter} onChange={setTradeFilter} />
            </View>
          }
          refreshControl={
            <RefreshControl
              refreshing={refreshing || status === "loading"}
              tintColor={colors.accent}
              onRefresh={() => void onRefresh()}
            />
          }
          renderItem={({ item }) =>
            item.card ? (
              <CollectibleRow
                item={item.card}
                owned={item.owned}
                tradeFlag={item.flag}
                onPress={() =>
                  router.push({ pathname: "/collectible/[id]", params: { id: item.id } })
                }
              />
            ) : null
          }
          ListEmptyComponent={
            <View style={styles.centered}>
              <AppText variant="subtitle">Your stash is empty</AppText>
              <PrimaryButton title="Browse catalog" onPress={() => router.push("/(tabs)")} />
            </View>
          }
        />
      ) : (
        <FlashList
          data={rows}
          keyExtractor={(row) => row.id}
          ListHeaderComponent={
            <View style={{ gap: spacing.sm }}>
              <CollectionProgress summary={summary} />
              {showPhotoImport ? (
                <PrimaryButton
                  title="Import from photos"
                  variant="ghost"
                  onPress={() => router.push("/photo-import")}
                />
              ) : null}
              <FilterChips chips={tradeChips} value={tradeFilter} onChange={setTradeFilter} />
            </View>
          }
          refreshControl={
            <RefreshControl
              refreshing={refreshing || status === "loading"}
              tintColor={colors.accent}
              onRefresh={() => void onRefresh()}
            />
          }
          renderItem={({ item }) =>
            item.card ? (
              <CollectibleRow
                item={item.card}
                owned={item.owned}
                tradeFlag={item.flag}
                onPress={() =>
                  router.push({ pathname: "/collectible/[id]", params: { id: item.id } })
                }
              />
            ) : null
          }
          ListEmptyComponent={
            <View style={styles.centered}>
              <AppText variant="subtitle">Your stash is empty</AppText>
              <PrimaryButton title="Browse catalog" onPress={() => router.push("/(tabs)")} />
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.lg,
    gap: spacing.md,
  },
  centerText: { textAlign: "center" },
  offline: { textAlign: "center", padding: spacing.sm, color: colors.warningFg },
});
