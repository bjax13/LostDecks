import * as Linking from "expo-linking";
import { type Href, router } from "expo-router";
import { useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { SITE_NAME, SITE_URL } from "@/src/brand";
import { AccountTradePreferences } from "@/src/components/account/AccountTradePreferences";
import { PublicSharePanel } from "@/src/components/account/PublicSharePanel";
import { ErrorBanner } from "@/src/components/ErrorBanner";
import { FeedbackModal } from "@/src/components/FeedbackModal";
import { AppText } from "@/src/components/ui/AppText";
import { PrimaryButton } from "@/src/components/ui/PrimaryButton";
import { SmallSpinner } from "@/src/components/ui/SmallSpinner";
import { useAuth } from "@/src/contexts/AuthContext";
import { useUserPreferences } from "@/src/hooks/useUserPreferences";
import { getAuthErrorMessage } from "@/src/lib/authErrorMessage";
import { hasFirebaseConfig } from "@/src/lib/firebase";
import { getUserFacingError } from "@/src/lib/userFacingError";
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
  const [feedbackOpen, setFeedbackOpen] = useState(false);

  useEffect(() => {
    setDisplayName(user?.displayName ?? "");
  }, [user?.displayName]);

  const onSaveDisplayName = async () => {
    setProfileError(null);
    try {
      await updateDisplayName(displayName);
    } catch (err) {
      setProfileError(getAuthErrorMessage(err as Error));
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={Platform.OS === "ios" ? 64 : 0}
    >
      <ScrollView contentContainerStyle={styles.content}>
        <AppText variant="title">{SITE_NAME}</AppText>
        <AppText variant="caption">{SITE_URL}</AppText>

        {prefsError ? (
          <ErrorBanner
            message={getUserFacingError(prefsError, "Could not load account settings.")}
          />
        ) : null}
        {profileError ? (
          <ErrorBanner message={profileError} onDismiss={() => setProfileError(null)} />
        ) : null}

        <View style={styles.card}>
          <AppText variant="label">Session</AppText>
          {!hasFirebaseConfig ? (
            <AppText variant="body">
              Browse works offline. Copy mobile/.env.example to .env, add your Firebase web app
              settings (EXPO_PUBLIC_FIREBASE_*), then restart Expo to enable sign-in, stash sync,
              and matches.
            </AppText>
          ) : loading ? (
            <SmallSpinner />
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

        {!user ? (
          <View style={styles.card}>
            <AppText variant="label">New collector?</AppText>
            <PrimaryButton
              title="Getting started (pin picks)"
              variant="ghost"
              onPress={() => router.push("/getting-started" as Href)}
            />
          </View>
        ) : null}

        {user ? (
          <>
            <AccountTradePreferences
              userEmail={user.email ?? ""}
              preferences={preferences}
              loading={prefsLoading}
              saving={saving}
              save={save}
            />
            <PublicSharePanel user={user} preferences={preferences} />
          </>
        ) : null}

        <View style={styles.card}>
          <AppText variant="label">Firebase</AppText>
          <AppText variant="body">
            {hasFirebaseConfig
              ? "Configured via environment variables in mobile/.env"
              : "Not configured — add your Firebase web app keys to mobile/.env"}
          </AppText>
        </View>

        <View style={styles.card}>
          <AppText variant="label">About & feedback</AppText>
          <PrimaryButton
            title="Send feedback"
            variant="ghost"
            onPress={() => setFeedbackOpen(true)}
          />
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
            PostHog in-app surveys remain web-only; feedback here uses the same email and Discord
            contacts as the web footer.
          </AppText>
        </View>
      </ScrollView>
      <FeedbackModal visible={feedbackOpen} onClose={() => setFeedbackOpen(false)} />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xl * 2 },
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
});
