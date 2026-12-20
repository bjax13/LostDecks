import { router, Stack } from "expo-router";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AiPhotoImportPanel } from "@/src/components/collection/AiPhotoImportPanel";
import { AppText } from "@/src/components/ui/AppText";
import { PrimaryButton } from "@/src/components/ui/PrimaryButton";
import { useAuth } from "@/src/contexts/AuthContext";
import { useUserCollection } from "@/src/hooks/useUserCollection";
import { hasFirebaseConfig } from "@/src/lib/firebase";
import { colors, spacing } from "@/src/theme/colors";

export default function PhotoImportScreen() {
  const insets = useSafeAreaInsets();
  const { user, loading: authLoading } = useAuth();
  const { entries } = useUserCollection(user?.uid);

  if (!hasFirebaseConfig) {
    return (
      <View style={styles.page}>
        <Stack.Screen options={{ title: "Photo import" }} />
        <AppText variant="body">Configure Firebase in mobile/.env to use photo import.</AppText>
      </View>
    );
  }

  if (authLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  if (!user) {
    return (
      <View style={styles.page}>
        <Stack.Screen options={{ title: "Photo import" }} />
        <AppText variant="subtitle">Sign in to import from photos</AppText>
        <PrimaryButton title="Sign in" onPress={() => router.push("/auth/login")} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={Platform.OS === "ios" ? 64 : 0}
    >
      <ScrollView
        contentContainerStyle={[
          styles.page,
          { paddingBottom: Math.max(insets.bottom, spacing.xl) },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <Stack.Screen options={{ title: "Photo import" }} />
        <AiPhotoImportPanel
          ownerUid={user.uid}
          existingEntries={entries}
          onImportComplete={() => router.back()}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: { padding: spacing.md, flexGrow: 1 },
  centered: { flex: 1, alignItems: "center", justifyContent: "center" },
});
