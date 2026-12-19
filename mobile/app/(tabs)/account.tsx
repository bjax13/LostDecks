import * as Linking from "expo-linking";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  TextInput,
  View,
} from "react-native";
import { SITE_NAME, SITE_URL } from "@/src/brand";
import { ErrorBanner } from "@/src/components/ErrorBanner";
import { AppText } from "@/src/components/ui/AppText";
import { PrimaryButton } from "@/src/components/ui/PrimaryButton";
import { useAuth } from "@/src/contexts/AuthContext";
import { useUserPreferences } from "@/src/hooks/useUserPreferences";
import { hasFirebaseConfig } from "@/src/lib/firebase";
import { colors, spacing } from "@/src/theme/colors";

export default function AccountScreen() {
  const { user, loading, logout, resetPassword, updateDisplayName } = useAuth();
  const {
    preferences,
    loading: prefsLoading,
    error: prefsError,
    saving,
    save,
  } = useUserPreferences(user?.uid);
  const [displayName, setDisplayName] = useState(user?.displayName ?? "");
  const [profileError, setProfileError] = useState<string | null>(null);
  const [matchingOptOut, setMatchingOptOut] = useState<boolean>(preferences.matchingOptOut);

  useEffect(() => {
    setMatchingOptOut(preferences.matchingOptOut);
  }, [preferences.matchingOptOut]);

  const onMatchingToggle = async (included: boolean) => {
    const nextOptOut = !included;
    const prev = matchingOptOut;
    setMatchingOptOut(nextOptOut);
    try {
      await save({ matchingOptOut: nextOptOut });
    } catch {
      setMatchingOptOut(prev);
    }
  };

  const onSaveDisplayName = async () => {
    setProfileError(null);
    try {
      await updateDisplayName(displayName);
    } catch (err) {
      setProfileError((err as Error).message);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView contentContainerStyle={styles.content}>
        <AppText variant="title">{SITE_NAME}</AppText>
        <AppText variant="caption">{SITE_URL}</AppText>

        {prefsError ? <ErrorBanner message={prefsError.message} /> : null}
        {profileError ? (
          <ErrorBanner message={profileError} onDismiss={() => setProfileError(null)} />
        ) : null}

        <View style={styles.card}>
          <AppText variant="label">Session</AppText>
          {loading ? (
            <ActivityIndicator color={colors.accent} />
          ) : user ? (
            <>
              <AppText variant="body">{user.email}</AppText>
              <TextInput
                style={styles.input}
                value={displayName}
                onChangeText={setDisplayName}
                placeholder="Display name"
                placeholderTextColor={colors.textSubtle}
              />
              <PrimaryButton
                title="Save display name"
                loading={saving}
                onPress={() => void onSaveDisplayName()}
              />
              <PrimaryButton title="Sign out" variant="ghost" onPress={() => void logout()} />
              <PrimaryButton
                title="Reset password email"
                variant="ghost"
                onPress={() => user.email && void resetPassword(user.email)}
              />
            </>
          ) : (
            <PrimaryButton title="Sign in" onPress={() => router.push("/auth/login")} />
          )}
        </View>

        {user ? (
          <View style={styles.card}>
            <AppText variant="label">Trade matching</AppText>
            {prefsLoading ? (
              <ActivityIndicator color={colors.accent} />
            ) : (
              <View style={styles.row}>
                <AppText variant="body">Include me in Matches</AppText>
                <Switch
                  value={!matchingOptOut}
                  onValueChange={onMatchingToggle}
                  trackColor={{ true: colors.accent }}
                />
              </View>
            )}
            <AppText variant="caption">
              Same Firestore `userPreferences` document as the web Account page. Lane, keep,
              contact, and location settings can still be edited on {SITE_URL}/account.
            </AppText>
          </View>
        ) : null}

        <View style={styles.card}>
          <AppText variant="label">Firebase</AppText>
          <AppText variant="body">
            {hasFirebaseConfig
              ? "Configured (env overrides or bundled public config)"
              : "Missing config"}
          </AppText>
        </View>

        <View style={styles.card}>
          <AppText variant="label">About & feedback</AppText>
          <PrimaryButton
            title="Open website"
            variant="ghost"
            onPress={() => void Linking.openURL(SITE_URL)}
          />
          <PrimaryButton
            title="Privacy & terms"
            variant="ghost"
            onPress={() => void Linking.openURL(`${SITE_URL}/privacy`)}
          />
          <AppText variant="caption">
            Feedback FAB and PostHog surveys are web-only for now.
          </AppText>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, gap: spacing.md },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.sm,
  },
  input: {
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    color: colors.text,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    minHeight: 44,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
});
