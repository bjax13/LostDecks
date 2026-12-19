import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { PrimaryButton } from "@/src/components/ui/PrimaryButton";
import { AppText } from "@/src/components/ui/AppText";
import { useAuth } from "@/src/contexts/AuthContext";
import { getSkuRecord } from "@/src/data/collectibles";
import { useTradeMatches } from "@/src/hooks/useTradeMatches";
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
  const { loading, error, matches, callerOptedOut, refreshAvailableInSeconds, reload } = useTradeMatches(
    user?.uid,
  );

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
          Sign in to view trade matches
        </AppText>
        <AppText variant="caption" style={styles.centerText}>
          Matches use the same `getTradeMatches` Cloud Function as the web app.
        </AppText>
        <PrimaryButton title="Sign in" onPress={() => router.push("/auth/login")} />
      </View>
    );
  }

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={loading}
          onRefresh={reload}
          tintColor={colors.accent}
          enabled={refreshAvailableInSeconds <= 0}
        />
      }
    >
      {loading && matches.length === 0 ? (
        <View style={styles.centeredInline}>
          <ActivityIndicator color={colors.accent} />
          <AppText variant="caption">Finding matches…</AppText>
        </View>
      ) : null}

      {error ? (
        <View style={styles.banner}>
          <AppText variant="label">Could not load matches</AppText>
          <AppText variant="caption">{error.message}</AppText>
        </View>
      ) : null}

      {callerOptedOut ? (
        <View style={styles.banner}>
          <AppText variant="body">
            You opted out of Matches on the web. Turn on &quot;Include me in Matches&quot; in Account settings
            on shardstash.web.app to appear here.
          </AppText>
        </View>
      ) : null}

      {matches.length === 0 && !loading && !error ? (
        <View style={styles.centeredInline}>
          <AppText variant="subtitle">No matches yet</AppText>
          <AppText variant="caption" style={styles.centerText}>
            Mark items ISO or UFT and add extras to your stash. Matches refresh every 30 seconds.
          </AppText>
        </View>
      ) : null}

      {matches.map((match) => (
        <View key={match.userId} style={styles.card}>
          <AppText variant="subtitle">{match.displayName}</AppText>
          {match.lanes.map((lane) => (
            <View key={lane.id} style={styles.lane}>
              <AppText variant="label">Lane · {lane.id}</AppText>
              <AppText variant="caption">They can send you</AppText>
              {lane.theyCanSend.map((item) => (
                <AppText key={`they-${item.skuId}`} variant="body">
                  · {formatSkuLabel(item.skuId)} ({item.extras} extra{item.extras === 1 ? "" : "s"})
                </AppText>
              ))}
              <AppText variant="caption" style={{ marginTop: spacing.sm }}>
                You can send them
              </AppText>
              {lane.youCanSend.map((item) => (
                <AppText key={`you-${item.skuId}`} variant="body">
                  · {formatSkuLabel(item.skuId)} (you own {item.owned})
                </AppText>
              ))}
            </View>
          ))}
        </View>
      ))}

      {refreshAvailableInSeconds > 0 ? (
        <AppText variant="caption" style={styles.cooldown}>
          Refresh available in {refreshAvailableInSeconds}s
        </AppText>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: spacing.md,
    gap: spacing.md,
    paddingBottom: spacing.xl,
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.lg,
    gap: spacing.md,
    backgroundColor: colors.background,
  },
  centeredInline: {
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing.lg,
  },
  centerText: { textAlign: "center" },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.sm,
  },
  lane: {
    marginTop: spacing.sm,
    gap: 4,
  },
  banner: {
    backgroundColor: colors.warningBg,
    padding: spacing.md,
    borderRadius: 10,
    gap: spacing.xs,
  },
  cooldown: {
    textAlign: "center",
    marginTop: spacing.sm,
  },
});