import { Image } from "expo-image";
import { useLocalSearchParams } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { Alert, ScrollView, StyleSheet, View } from "react-native";
import { PinThumbnail } from "@/src/components/PinThumbnail";
import { QuantityStepper } from "@/src/components/QuantityStepper";
import { AppText } from "@/src/components/ui/AppText";
import { PrimaryButton } from "@/src/components/ui/PrimaryButton";
import { useAuth } from "@/src/contexts/AuthContext";
import { getCollectibleRecord, resolveSkuId } from "@/src/data/collectibles";
import { pinImageUrl } from "@/src/lib/pinImage";
import { normalizeTradeFlag, TRADE_FLAG_ISO, TRADE_FLAG_UFT } from "@/src/lib/tradeFlag";
import { useOwnedBySku } from "@/src/hooks/useOwnedBySku";
import { useUserCollection } from "@/src/hooks/useUserCollection";
import {
  addToCollection,
  decrementFromCollection,
  setCollectionTradeFlag,
} from "@/src/services/collectionMutations";
import { colors, spacing } from "@/src/theme/colors";

export default function CollectibleDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const collectible = getCollectibleRecord(id ?? "");
  const { user } = useAuth();
  const { entries } = useUserCollection(user?.uid);
  const { ownedBySkuId, tradeFlagBySkuId } = useOwnedBySku(entries);
  const [busySku, setBusySku] = useState<string | null>(null);

  const finishes = useMemo(() => {
    if (!collectible) return [];
    if (collectible.category === "pin") return [null];
    return collectible.finishes?.length ? collectible.finishes : ["DUN", "FOIL"];
  }, [collectible]);

  const onMutate = useCallback(
    async (skuId: string, fn: () => Promise<unknown>) => {
      if (!user) {
        Alert.alert("Sign in required", "Sign in to update your stash.");
        return;
      }
      setBusySku(skuId);
      try {
        await fn();
      } catch (err) {
        Alert.alert("Collection", (err as Error).message ?? "Update failed");
      } finally {
        setBusySku(null);
      }
    },
    [user],
  );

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
      {heroUri ? (
        <Image source={{ uri: heroUri }} style={styles.hero} contentFit="cover" />
      ) : isPin ? (
        <PinThumbnail pinId={collectible.id} name={collectible.displayName} imageVersion={collectible.image} size={160} />
      ) : null}

      <AppText variant="title">{collectible.displayName}</AppText>
      <AppText variant="caption">
        {collectible.id} · {collectible.storyTitle ?? collectible.setName}
      </AppText>
      <AppText variant="body">{collectible.detail}</AppText>

      <AppText variant="label" style={styles.section}>
        Your copies
      </AppText>
      {!user ? (
        <AppText variant="caption">Sign in from Account to add this item to your stash.</AppText>
      ) : null}

      {finishes.map((finish: string | null) => {
        const skuId = resolveSkuId(collectible as never, finish as never) ?? "";
        const owned = ownedBySkuId[skuId] ?? 0;
        const flag = normalizeTradeFlag(tradeFlagBySkuId[skuId]);
        const label = finish ? finish : isPin ? "Pin" : "SKU";

        return (
          <View key={skuId} style={styles.finishRow}>
            <View style={styles.finishMeta}>
              <AppText variant="subtitle">{label}</AppText>
              <AppText variant="caption">{skuId}</AppText>
            </View>
            <QuantityStepper
              quantity={owned}
              loading={busySku === skuId}
              disabled={!user}
              onIncrement={() =>
                void onMutate(skuId, () => addToCollection(user!, { card: collectible, finish }))
              }
              onDecrement={() =>
                void onMutate(skuId, () => decrementFromCollection(user!, { card: collectible, finish }))
              }
            />
            <View style={styles.tradeRow}>
              <PrimaryButton
                title="ISO"
                variant={flag === TRADE_FLAG_ISO ? "primary" : "ghost"}
                disabled={!user || busySku === skuId}
                onPress={() =>
                  void onMutate(skuId, () =>
                    setCollectionTradeFlag(user!, {
                      card: collectible,
                      finish,
                      tradeFlag: flag === TRADE_FLAG_ISO ? null : TRADE_FLAG_ISO,
                    }),
                  )
                }
              />
              <PrimaryButton
                title="UFT"
                variant={flag === TRADE_FLAG_UFT ? "primary" : "ghost"}
                disabled={!user || busySku === skuId}
                onPress={() =>
                  void onMutate(skuId, () =>
                    setCollectionTradeFlag(user!, {
                      card: collectible,
                      finish,
                      tradeFlag: flag === TRADE_FLAG_UFT ? null : TRADE_FLAG_UFT,
                    }),
                  )
                }
              />
            </View>
          </View>
        );
      })}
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
    backgroundColor: colors.background,
  },
  hero: {
    width: "100%",
    height: 220,
    borderRadius: 12,
    backgroundColor: colors.cardPlaceholder,
  },
  section: {
    marginTop: spacing.sm,
  },
  finishRow: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.md,
  },
  finishMeta: {
    gap: 4,
  },
  tradeRow: {
    flexDirection: "row",
    gap: spacing.sm,
  },
});