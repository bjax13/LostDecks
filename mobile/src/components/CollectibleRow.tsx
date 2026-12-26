import { Pressable, StyleSheet, View } from "react-native";
import { colors, spacing } from "../theme/colors";
import type { CollectibleRecord } from "../types/collectible";
import { PinThumbnail } from "./PinThumbnail";
import { AppText } from "./ui/AppText";

export function CollectibleRow({
  item,
  owned,
  tradeFlag,
  onPress,
}: {
  item: CollectibleRecord;
  owned?: number;
  tradeFlag?: string | null;
  onPress: () => void;
}) {
  const isPin = item.category === "pin";

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Open ${item.displayName}`}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      {isPin ? (
        <PinThumbnail pinId={item.id} name={item.displayName} imageVersion={item.image} size={64} />
      ) : (
        <View style={styles.cardThumb}>
          <AppText variant="caption">{item.category.slice(0, 3).toUpperCase()}</AppText>
        </View>
      )}
      <View style={styles.meta}>
        <AppText variant="subtitle" numberOfLines={2}>
          {item.displayName}
        </AppText>
        <AppText variant="caption" numberOfLines={1}>
          {item.id} · {item.storyTitle ?? item.setName}
        </AppText>
        <View style={styles.badges}>
          {owned != null && owned > 0 ? (
            <AppText variant="caption" style={styles.ownedBadge}>
              Owned ×{owned}
            </AppText>
          ) : null}
          {tradeFlag ? (
            <AppText variant="caption" style={tradeFlag === "iso" ? styles.iso : styles.uft}>
              {tradeFlag.toUpperCase()}
            </AppText>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    gap: spacing.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
  pressed: {
    backgroundColor: colors.accentMuted,
  },
  cardThumb: {
    width: 64,
    height: 64,
    borderRadius: 10,
    backgroundColor: colors.cardPlaceholder,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.border,
  },
  meta: {
    flex: 1,
    gap: 4,
    justifyContent: "center",
  },
  badges: {
    flexDirection: "row",
    gap: spacing.sm,
    flexWrap: "wrap",
  },
  ownedBadge: {
    color: colors.success,
  },
  iso: {
    color: colors.iso,
  },
  uft: {
    color: colors.uft,
  },
});
