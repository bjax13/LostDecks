import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { colors, spacing } from "../theme/colors";
import { AppText } from "./ui/AppText";

export function QuantityStepper({
  quantity,
  onIncrement,
  onDecrement,
  disabled,
  loading,
}: {
  quantity: number;
  onIncrement: () => void;
  onDecrement: () => void;
  disabled?: boolean;
  loading?: boolean;
}) {
  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Decrease quantity"
        onPress={onDecrement}
        disabled={disabled || loading}
        style={({ pressed }) => [
          styles.btn,
          pressed && styles.pressed,
          disabled && styles.disabled,
        ]}
      >
        <AppText variant="label">−</AppText>
      </Pressable>
      <View style={styles.qty}>
        {loading ? (
          <ActivityIndicator color={colors.text} />
        ) : (
          <AppText variant="subtitle">{quantity}</AppText>
        )}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Increase quantity"
        onPress={onIncrement}
        disabled={disabled || loading}
        style={({ pressed }) => [
          styles.btn,
          pressed && styles.pressed,
          disabled && styles.disabled,
        ]}
      >
        <AppText variant="label">+</AppText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  btn: {
    width: 44,
    height: 44,
    borderRadius: 8,
    backgroundColor: colors.accentMuted,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.border,
  },
  qty: {
    minWidth: 36,
    alignItems: "center",
  },
  pressed: {
    opacity: 0.8,
  },
  disabled: {
    opacity: 0.4,
  },
});
