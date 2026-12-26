import { Link, Stack } from "expo-router";
import { StyleSheet, View } from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { colors, spacing } from "@/src/theme/colors";

export default function NotFoundScreen() {
  return (
    <>
      <Stack.Screen options={{ title: "Not found" }} />
      <View style={styles.container}>
        <AppText variant="title">This screen does not exist.</AppText>
        <Link href="/" style={styles.link}>
          <AppText style={styles.linkText}>Go to Browse</AppText>
        </Link>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.lg,
    backgroundColor: colors.background,
  },
  link: {
    marginTop: spacing.md,
  },
  linkText: {
    color: colors.accent,
  },
});
