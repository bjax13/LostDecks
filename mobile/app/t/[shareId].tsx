import { type Href, router, Stack, useLocalSearchParams } from "expo-router";
import { Timestamp } from "firebase/firestore";
import { useEffect, useMemo, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { SITE_NAME, SITE_URL } from "@/src/brand";
import { AppText } from "@/src/components/ui/AppText";
import { PrimaryButton } from "@/src/components/ui/PrimaryButton";
import { SmallSpinner } from "@/src/components/ui/SmallSpinner";
import { fetchShareSnapshot, formatShareUpdatedAt, isShareStale } from "@/src/lib/tradeShares";
import { formatPublicShareLists } from "@/src/publicTradeList/formatPublicShareLists";
import { colors, spacing } from "@/src/theme/colors";

type LoadStatus = "loading" | "ready" | "missing" | "error";

export default function PublicTradeListScreen() {
  const { shareId } = useLocalSearchParams<{ shareId: string }>();
  const [status, setStatus] = useState<LoadStatus>("loading");
  const [share, setShare] = useState<Record<string, unknown> | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const dateFormatter = useMemo(
    () => new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }),
    [],
  );

  // biome-ignore lint/correctness/useExhaustiveDependencies: reloadToken re-triggers fetch after retry
  useEffect(() => {
    let cancelled = false;

    async function load() {
      const id = typeof shareId === "string" ? shareId : Array.isArray(shareId) ? shareId[0] : "";
      if (!id) {
        setStatus("missing");
        return;
      }
      setStatus("loading");
      try {
        const snapshot = await fetchShareSnapshot(id);
        if (cancelled) return;
        if (!snapshot) {
          setShare(null);
          setStatus("missing");
          return;
        }
        setShare(snapshot);
        setStatus("ready");
      } catch (err) {
        console.error("Failed to load shared trade list", err);
        if (!cancelled) {
          setShare(null);
          setStatus("error");
        }
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [shareId, reloadToken]);

  if (status === "loading") {
    return (
      <View style={[styles.page, styles.centered]}>
        <Stack.Screen options={{ title: "Trade list" }} />
        <SmallSpinner />
        <AppText variant="body">Loading trade list…</AppText>
      </View>
    );
  }

  if (status === "error") {
    return (
      <View style={styles.page}>
        <Stack.Screen options={{ title: "Trade list" }} />
        <AppText variant="title">Couldn't load this trade list</AppText>
        <PrimaryButton title="Try again" onPress={() => setReloadToken((n) => n + 1)} />
      </View>
    );
  }

  if (status === "missing" || !share) {
    return (
      <View style={styles.page}>
        <Stack.Screen options={{ title: "Trade list" }} />
        <AppText variant="title">This list isn't shared anymore</AppText>
        <AppText variant="body">
          The owner may have stopped sharing, or this link is out of date.
        </AppText>
        <PrimaryButton
          title={`Start on ${SITE_NAME}`}
          onPress={() => router.push("/getting-started" as Href)}
        />
      </View>
    );
  }

  const { iso, uft } = formatPublicShareLists(share as { iso?: string; uft?: string });
  const updatedLabel = formatShareUpdatedAt(share.updatedAt, dateFormatter);
  const stale = isShareStale(
    share.updatedAt instanceof Timestamp ? share.updatedAt : (share.updatedAt as Date),
  );
  const displayName =
    typeof share.displayName === "string" ? share.displayName.trim() : "Collector";

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Stack.Screen options={{ title: "Trade list" }} />
      <AppText variant="title">{displayName}'s trade list</AppText>
      {stale ? <AppText variant="caption">May be out of date</AppText> : null}
      {updatedLabel ? <AppText variant="caption">Last updated {updatedLabel}</AppText> : null}
      {typeof share.discordHandle === "string" && share.discordHandle ? (
        <AppText variant="body">Discord: {share.discordHandle}</AppText>
      ) : null}
      {typeof share.region === "string" && share.region ? (
        <AppText variant="body">Region: {share.region}</AppText>
      ) : null}

      <AppText variant="label">ISO (looking for)</AppText>
      {iso.length === 0 ? (
        <AppText variant="body">None listed.</AppText>
      ) : (
        iso.map((line) => (
          <AppText key={`iso-${line}`} variant="body">
            • {line}
          </AppText>
        ))
      )}

      <AppText variant="label">UFT (up for trade)</AppText>
      {uft.length === 0 ? (
        <AppText variant="body">None listed.</AppText>
      ) : (
        uft.map((line) => (
          <AppText key={`uft-${line}`} variant="body">
            • {line}
          </AppText>
        ))
      )}

      <AppText variant="caption">Public list hosted on {SITE_URL}</AppText>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: {
    padding: spacing.md,
    gap: spacing.sm,
    backgroundColor: colors.background,
    flexGrow: 1,
  },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
});
