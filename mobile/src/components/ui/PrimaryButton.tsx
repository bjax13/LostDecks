import { ActivityIndicator, Pressable, type PressableProps, StyleSheet } from "react-native";
import { colors, spacing } from "../../theme/colors";
import { AppText } from "./AppText";

export function PrimaryButton({
  title,
  loading,
  variant = "primary",
  ...props
}: PressableProps & {
  title: string;
  loading?: boolean;
  variant?: "primary" | "ghost" | "danger";
}) {
  return (
    <Pressable
      accessibilityRole="button"
      {...props}
      style={({ pressed }) => [
        styles.base,
        variant === "ghost" && styles.ghost,
        variant === "danger" && styles.danger,
        props.disabled && styles.disabled,
        pressed && styles.pressed,
        typeof props.style === "function" ? props.style({ pressed }) : props.style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={colors.text} />
      ) : (
        <AppText variant="label" style={styles.title}>
          {title}
        </AppText>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    backgroundColor: colors.accent,
    paddingVertical: spacing.sm + 4,
    paddingHorizontal: spacing.md,
    borderRadius: 10,
    alignItems: "center",
    minHeight: 44,
    justifyContent: "center",
  },
  ghost: {
    backgroundColor: colors.accentMuted,
  },
  danger: {
    backgroundColor: colors.danger,
  },
  disabled: {
    opacity: 0.5,
  },
  pressed: {
    opacity: 0.85,
  },
  title: {
    color: colors.text,
  },
});
