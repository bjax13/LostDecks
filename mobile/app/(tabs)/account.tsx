import { ScrollView, StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { AppText } from "@/src/components/ui/AppText";
import { PrimaryButton } from "@/src/components/ui/PrimaryButton";
import { SITE_NAME, SITE_URL } from "@/src/brand";
import { useAuth } from "@/src/contexts/AuthContext";
import { hasFirebaseConfig } from "@/src/lib/firebase";
import { colors, spacing } from "@/src/theme/colors";

export default function AccountScreen() {
  const { user, loading, logout, hasFirebaseConfig: configured } = useAuth();

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <AppText variant="title">{SITE_NAME}</AppText>
      <AppText variant="caption">Mobile companion for {SITE_URL}</AppText>

      <View style={styles.card}>
        <AppText variant="label">Session</AppText>
        {loading ? (
          <AppText variant="body">Checking session…</AppText>
        ) : user ? (
          <>
            <AppText variant="body">{user.displayName || user.email}</AppText>
            <AppText variant="caption">{user.uid}</AppText>
            <PrimaryButton title="Sign out" variant="ghost" onPress={() => void logout()} />
          </>
        ) : (
          <>
            <AppText variant="body">Browsing as guest</AppText>
            <PrimaryButton title="Sign in" onPress={() => router.push("/auth/login")} />
          </>
        )}
      </View>

      <View style={styles.card}>
        <AppText variant="label">Firebase</AppText>
        <AppText variant="body">{configured ? "Configured" : "Not configured — add EXPO_PUBLIC_FIREBASE_*"}</AppText>
        {!hasFirebaseConfig ? (
          <AppText variant="caption">Copy mobile/.env.example to mobile/.env for local development.</AppText>
        ) : null}
      </View>

      <View style={styles.card}>
        <AppText variant="label">Social sign-in (later)</AppText>
        <AppText variant="caption">
          Email/password works with the Firebase JS SDK and AsyncStorage persistence today. Google and Apple sign-in
          need native config: GoogleService-Info.plist, reversed client ID URL scheme, and expo-auth-session / Apple
          capability when you are ready for TestFlight.
        </AppText>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: spacing.md,
    gap: spacing.md,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.sm,
  },
});