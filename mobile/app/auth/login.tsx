import { router } from "expo-router";
import { useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, StyleSheet, TextInput, View } from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { PrimaryButton } from "@/src/components/ui/PrimaryButton";
import { useAuth } from "@/src/contexts/AuthContext";
import { getAuthErrorMessage } from "@/src/lib/authErrorMessage";
import { colors, spacing } from "@/src/theme/colors";

export default function LoginScreen() {
  const { login, register, resetPassword, error, clearError } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [mode, setMode] = useState<"login" | "register">("login");
  const [busy, setBusy] = useState(false);

  const onSubmit = async () => {
    clearError();
    setBusy(true);
    try {
      if (mode === "login") {
        await login(email.trim(), password);
      } else {
        await register(email.trim(), password, { displayName: displayName.trim() });
      }
      router.replace("/(tabs)");
    } catch (err) {
      Alert.alert("Authentication", getAuthErrorMessage(err as Error));
    } finally {
      setBusy(false);
    }
  };

  const onReset = async () => {
    if (!email.trim()) {
      Alert.alert("Reset password", "Enter your email first.");
      return;
    }
    setBusy(true);
    try {
      await resetPassword(email.trim());
      Alert.alert(
        "Reset password",
        getAuthErrorMessage(null, { operation: "reset" }) || "Check your email.",
      );
    } catch (err) {
      Alert.alert("Reset password", getAuthErrorMessage(err as Error, { operation: "reset" }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={Platform.OS === "ios" ? 64 : 0}
      style={styles.screen}
    >
      <View style={styles.form}>
        <AppText variant="title">{mode === "login" ? "Sign in" : "Create account"}</AppText>
        {mode === "register" ? (
          <TextInput
            style={styles.input}
            placeholder="Display name (optional)"
            placeholderTextColor={colors.textSubtle}
            value={displayName}
            onChangeText={setDisplayName}
          />
        ) : null}
        <TextInput
          style={styles.input}
          placeholder="Email"
          placeholderTextColor={colors.textSubtle}
          autoCapitalize="none"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
        />
        <TextInput
          style={styles.input}
          placeholder="Password"
          placeholderTextColor={colors.textSubtle}
          secureTextEntry
          value={password}
          onChangeText={setPassword}
        />
        {error ? (
          <AppText variant="caption" style={styles.error}>
            {getAuthErrorMessage(error)}
          </AppText>
        ) : null}
        <PrimaryButton
          title={mode === "login" ? "Sign in" : "Create account"}
          loading={busy}
          onPress={() => void onSubmit()}
        />
        <PrimaryButton
          title={mode === "login" ? "Need an account? Register" : "Have an account? Sign in"}
          variant="ghost"
          onPress={() => setMode((m) => (m === "login" ? "register" : "login"))}
        />
        {mode === "login" ? (
          <PrimaryButton title="Forgot password" variant="ghost" onPress={() => void onReset()} />
        ) : null}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: "center",
    padding: spacing.md,
  },
  form: {
    gap: spacing.md,
  },
  input: {
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    color: colors.text,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 4,
    fontSize: 16,
    minHeight: 44,
  },
  error: {
    color: colors.danger,
  },
});
