import { Pressable, StyleSheet, View } from "react-native";
import { colors, spacing } from "../theme/colors";
import { AppText } from "./ui/AppText";

export function ErrorBanner({ message, onDismiss }: { message: string; onDismiss?: () => void }) {
  if (!message) return null;
  return (
    <View style={styles.banner} accessibilityRole="alert">
      <AppText variant="body" style={styles.text}>
        {message}
      </AppText>
      {onDismiss ? (
        <Pressable accessibilityRole="button" onPress={onDismiss} hitSlop={8}>
          <AppText variant="label">Dismiss</AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    backgroundColor: colors.danger,
    padding: spacing.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  text: {
    flex: 1,
  },
});
