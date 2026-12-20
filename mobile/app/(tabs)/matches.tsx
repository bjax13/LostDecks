import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  View,
} from "react-native";
import { MATCHES_VIEWED } from "@/src/analytics/events";
import { captureEvent } from "@/src/analytics/posthog";
import { SITE_NAME, SITE_URL } from "@/src/brand";
import { ErrorBanner } from "@/src/components/ErrorBanner";
import { FilterChips } from "@/src/components/FilterChips";
import { SearchField } from "@/src/components/SearchField";
import { AppText } from "@/src/components/ui/AppText";
import { ListRowSkeleton } from "@/src/components/ui/ListRowSkeleton";
import { PrimaryButton } from "@/src/components/ui/PrimaryButton";
import { SmallSpinner } from "@/src/components/ui/SmallSpinner";
import { useAuth } from "@/src/contexts/AuthContext";
import { getSkuRecord } from "@/src/data/collectibles";
import { useMatchesExplorer } from "@/src/hooks/useMatchesExplorer";
import { useTradeMatches } from "@/src/hooks/useTradeMatches";
import { useUserPreferences } from "@/src/hooks/useUserPreferences";
import { LOCATION_FILTER_OPTIONS, matchLaneLabels } from "@/src/matches/constants";
import { colors, spacing } from "@/src/theme/colors";

function formatSkuLabel(skuId: string) {
  const sku = getSkuRecord(skuId);
  if (!sku) return skuId;
  const name = sku.card?.displayName ?? sku.cardId;
  const finish = sku.finish ? ` (${sku.finish})` : "";
  return `${name}${finish}`;
}

export default function MatchesScreen() {
  const { user, loading: authLoading } = useAuth();
  const [locationFilter, setLocationFilter] =
    useState<(typeof LOCATION_FILTER_OPTIONS)[number]["value"]>("off");
  const trade = useTradeMatches(user?.uid, { locationFilter, ready: Boolean(user) });
  const explorer = useMatchesExplorer({ matches: trade.matches });
  const { preferences } = useUserPreferences(user?.uid);
  const [expanded, setExpanded] = useState<string | null>(null);
  const matchesViewedKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!user || authLoading || trade.loading || trade.error) {
      return;
    }
    const key = `${trade.pageIndex}:${trade.matches.length}:${trade.callerOptedOut}`;
    if (matchesViewedKeyRef.current === key) {
      return;
    }
    matchesViewedKeyRef.current = key;
    captureEvent(MATCHES_VIEWED, {
      matchCount: trade.matches.length,
      callerOptedOut: trade.callerOptedOut,
      pageIndex: trade.pageIndex,
    });
  }, [
    authLoading,
    trade.callerOptedOut,
    trade.error,
    trade.loading,
    trade.matches.length,
    trade.pageIndex,
    user,
  ]);

  const shareTradeList = async () => {
    const shareId = preferences.publicShareId?.trim();
    const url = shareId ? `${SITE_URL}/t/${shareId}` : SITE_URL;
    const message = shareId
      ? `My ${SITE_NAME} trade list: ${url}`
      : `Browse my ${SITE_NAME} collection — open ${SITE_URL} and sign in to share a public trade link from Account.`;
    await Share.share({ message, url });
  };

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
        <AppText variant="subtitle">Sign in to view trade matches</AppText>
        <PrimaryButton title="Sign in" onPress={() => router.push("/auth/login")} />
      </View>
    );
  }

  const locationChips = LOCATION_FILTER_OPTIONS.map((o) => ({ value: o.value, label: o.label }));

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={trade.loading}
          onRefresh={trade.reload}
          tintColor={colors.accent}
          enabled={trade.refreshAvailableInSeconds <= 0}
        />
      }
    >
      <View style={styles.toolbar}>
        <SearchField
          value={explorer.searchTerm}
          onChangeText={explorer.setSearchTerm}
          placeholder="Search collectors or SKUs"
        />
        <FilterChips
          chips={locationChips}
          value={locationFilter}
          onChange={(v) => setLocationFilter(v as typeof locationFilter)}
        />
        <FilterChips
          chips={[
            { value: "all", label: "All lanes" },
            { value: "dun", label: "Dun" },
            { value: "foil", label: "Foil" },
            { value: "pins", label: "Pins" },
          ]}
          value={explorer.laneFilter}
          onChange={explorer.setLaneFilter}
        />
        <PrimaryButton
          title="Share my trade list"
          variant="ghost"
          onPress={() => void shareTradeList()}
        />
      </View>

      {trade.error ? (
        <ErrorBanner message={(trade.error as Error).message || "Could not load matches."} />
      ) : null}
      {trade.callerOptedOut ? (
        <AppText variant="body" style={styles.banner}>
          Include me in Matches is off — enable it under Account.
        </AppText>
      ) : null}

      {trade.loading && explorer.matches.length === 0 ? (
        <View style={styles.loadingBlock}>
          <SmallSpinner />
          <ListRowSkeleton rows={3} />
        </View>
      ) : null}

      {explorer.matches.length === 0 && !trade.loading ? (
        <View style={styles.emptyCard}>
          <AppText variant="subtitle">No matches yet</AppText>
          <AppText variant="caption" style={styles.centerText}>
            Mark ISO/UFT on cards in your stash and keep a few extras to trade. Matches appear when
            another collector wants what you have.
          </AppText>
          <PrimaryButton
            title="Go to stash"
            variant="ghost"
            onPress={() => router.push("/(tabs)/collection")}
          />
        </View>
      ) : null}

      <AppText variant="caption">
        Page {trade.pageIndex} · {explorer.matches.length} of {explorer.totalListed} collectors
        (filtered)
      </AppText>

      {explorer.matches.map((match) => (
        <View key={match.userId} style={styles.card}>
          <Pressable onPress={() => setExpanded(expanded === match.userId ? null : match.userId)}>
            <AppText variant="subtitle">
              {match.displayName} {expanded === match.userId ? "▾" : "▸"}
            </AppText>
          </Pressable>
          {(expanded === match.userId ? match.lanes : match.lanes.slice(0, 1)).map(
            (lane: {
              id: string;
              theyCanSend: { skuId: string; extras: number }[];
              youCanSend: { skuId: string; owned: number }[];
            }) => (
              <View key={lane.id} style={styles.lane}>
                <AppText variant="label">{matchLaneLabels[lane.id] ?? lane.id}</AppText>
                <AppText variant="caption">They can send you</AppText>
                {lane.theyCanSend.map((item: { skuId: string; extras: number }) => (
                  <AppText key={`t-${item.skuId}`} variant="body">
                    · {formatSkuLabel(item.skuId)} ({item.extras} extra
                    {item.extras === 1 ? "" : "s"})
                  </AppText>
                ))}
                <AppText variant="caption" style={{ marginTop: spacing.sm }}>
                  You can send them
                </AppText>
                {lane.youCanSend.map((item: { skuId: string; owned: number }) => (
                  <AppText key={`y-${item.skuId}`} variant="body">
                    · {formatSkuLabel(item.skuId)} (own {item.owned})
                  </AppText>
                ))}
              </View>
            ),
          )}
        </View>
      ))}

      <View style={styles.pager}>
        <PrimaryButton
          title="Previous"
          variant="ghost"
          disabled={!trade.canGoPrevious}
          onPress={trade.goToPreviousPage}
        />
        <PrimaryButton
          title="Next"
          variant="ghost"
          disabled={!trade.canGoNext}
          onPress={trade.goToNextPage}
        />
      </View>
      {trade.refreshAvailableInSeconds > 0 ? (
        <AppText variant="caption" style={styles.centerText}>
          Refresh in {trade.refreshAvailableInSeconds}s
        </AppText>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xl },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.lg,
    gap: spacing.md,
  },
  toolbar: { gap: spacing.sm },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.sm,
  },
  lane: { gap: 4, marginTop: spacing.xs },
  banner: { backgroundColor: colors.warningBg, padding: spacing.md, borderRadius: 8 },
  centerText: { textAlign: "center" },
  pager: { flexDirection: "row", justifyContent: "space-between", gap: spacing.md },
  loadingBlock: { gap: spacing.md, marginTop: spacing.sm },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.sm,
    alignItems: "center",
  },
});
