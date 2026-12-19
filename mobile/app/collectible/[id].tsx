import { Image } from "expo-image";
import { useLocalSearchParams } from "expo-router";
import { useMemo } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { ErrorBanner } from "@/src/components/ErrorBanner";
import { PinThumbnail } from "@/src/components/PinThumbnail";
import { QuantityStepper } from "@/src/components/QuantityStepper";
import { AppText } from "@/src/components/ui/AppText";
import { PrimaryButton } from "@/src/components/ui/PrimaryButton";
import { useAuth } from "@/src/contexts/AuthContext";
import { getCollectibleRecord, resolveSkuId } from "@/src/data/collectibles";
import { useCollectionActions } from "@/src/hooks/useCollectionActions";
import { useUserCollection } from "@/src/hooks/useUserCollection";
import { pinImageUrl } from "@/src/lib/pinImage";
import { TRADE_FLAG_ISO, TRADE_FLAG_UFT } from "@/src/lib/tradeFlag";
import { colors, spacing } from "@/src/theme/colors";

export default function CollectibleDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const collectible = getCollectibleRecord(id ?? "");
  const { user } = useAuth();
  const { entries } = useUserCollection(user?.uid);
  const actions = useCollectionActions(user, entries);

  const finishes = useMemo(() => {
    if (!collectible) return [];
    if (collectible.category === "pin") return [null];
    return collectible.finishes?.length ? collectible.finishes : ["DUN", "FOIL"];
  }, [collectible]);

  if (!collectible) {
    return (
      <View style={styles.centered}>
        <AppText variant="subtitle">Item not found</AppText>
      </View>
    );
  }

  const isPin = collectible.category === "pin";
  const heroUri = isPin ? pinImageUrl(collectible.id, 320, collectible.image) : null;

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <ErrorBanner message={actions.errorBanner ?? ""} onDismiss={actions.clearError} />
      {heroUri ? (
        <Image source={{ uri: heroUri }} style={styles.hero} contentFit="cover" transition={200} />
      ) : isPin ? (
        <PinThumbnail
          pinId={collectible.id}
          name={collectible.displayName}
          imageVersion={collectible.image}
          size={160}
        />
      ) : null}

      <AppText variant="title">{collectible.displayName}</AppText>
      <AppText variant="caption">
        {collectible.id} · {collectible.storyTitle ?? collectible.setName}
      </AppText>

      {finishes.map((finish: string | null) => {
        const skuId = resolveSkuId(collectible as never, finish as never) ?? "";
        const owned = actions.ownedBySkuId[skuId] ?? 0;
        const flag = actions.tradeFlagBySkuId[skuId] ?? null;
        const label = finish ?? (isPin ? "Pin" : "SKU");

        return (
          <View key={skuId} style={styles.finishRow}>
            <AppText variant="subtitle">{label}</AppText>
            <AppText variant="caption">{skuId}</AppText>
            <QuantityStepper
              quantity={owned}
              loading={actions.busySku === skuId}
              disabled={!user}
              onIncrement={() => void actions.addOne(collectible, finish)}
              onDecrement={() => void actions.removeOne(collectible, finish)}
            />
            <View style={styles.tradeRow}>
              <PrimaryButton
                title="ISO"
                variant={flag === TRADE_FLAG_ISO ? "primary" : "ghost"}
                disabled={!user || actions.busySku === skuId}
                onPress={() => void actions.toggleFlag(collectible, finish, TRADE_FLAG_ISO)}
              />
              <PrimaryButton
                title="UFT"
                variant={flag === TRADE_FLAG_UFT ? "primary" : "ghost"}
                disabled={!user || actions.busySku === skuId}
                onPress={() => void actions.toggleFlag(collectible, finish, TRADE_FLAG_UFT)}
              />
            </View>
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xl },
  centered: { flex: 1, alignItems: "center", justifyContent: "center" },
  hero: { width: "100%", height: 220, borderRadius: 12, backgroundColor: colors.cardPlaceholder },
  finishRow: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.md,
  },
  tradeRow: { flexDirection: "row", gap: spacing.sm },
});
