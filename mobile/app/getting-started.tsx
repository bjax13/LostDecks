import { router, Stack } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { GETTING_STARTED_SAVED, GETTING_STARTED_STEP } from "@/src/analytics/events";
import { captureEvent } from "@/src/analytics/posthog";
import { SITE_NAME } from "@/src/brand";
import { QuantityStepper } from "@/src/components/QuantityStepper";
import { AppText } from "@/src/components/ui/AppText";
import { PrimaryButton } from "@/src/components/ui/PrimaryButton";
import { useAuth } from "@/src/contexts/AuthContext";
import { savePendingPicks } from "@/src/lib/pendingPicks";
import pinsCatalog from "@/src/storyData/pins-catalog.json";
import { colors, spacing } from "@/src/theme/colors";

type PinRow = { id: string; name: string; series: string };

const MAX_QTY = 5;

export default function GettingStartedScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [status, setStatus] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    captureEvent(GETTING_STARTED_STEP, {
      step: "chasmfriends",
      collectibleType: "pins",
    });
  }, []);

  const chasmPins = useMemo(
    () => (pinsCatalog.pins as PinRow[]).filter((p) => p.series === "ChasmFriends"),
    [],
  );

  const [quantities, setQuantities] = useState<Record<string, number>>(() => {
    const initial: Record<string, number> = {};
    for (const pin of (pinsCatalog.pins as PinRow[]).filter((p) => p.series === "ChasmFriends")) {
      initial[pin.id.toUpperCase()] = 0;
    }
    return initial;
  });

  const onSave = async () => {
    setSaving(true);
    setStatus(null);
    const ok = await savePendingPicks(quantities, {
      utm_source: "mobile",
      utm_campaign: "getting_started",
    });
    setSaving(false);
    if (!ok) {
      setStatus("Could not save picks on this device.");
      return;
    }
    captureEvent(GETTING_STARTED_SAVED, {
      collectibleType: "pins",
      created: 0,
      updated: 0,
      deleted: 0,
    });
    setStatus("Saved on this device.");
    if (user) {
      router.replace("/(tabs)/collection");
    } else {
      router.push("/auth/login");
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={Platform.OS === "ios" ? 64 : 0}
    >
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, spacing.xl) + spacing.md },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <Stack.Screen options={{ title: "Getting started" }} />
        <AppText variant="title">Welcome to {SITE_NAME}</AppText>
        <AppText variant="body">
          Mark pins you already own. Your selections stay on this device for up to seven days and
          merge into your stash automatically when you sign in—the same onboarding flow as the
          website.
        </AppText>

        <AppText variant="label">ChasmFriends pins</AppText>
        {chasmPins.map((pin) => {
          const key = pin.id.toUpperCase();
          return (
            <View key={key} style={styles.row}>
              <View style={{ flex: 1 }}>
                <AppText variant="body">{pin.name}</AppText>
                <AppText variant="caption">{key}</AppText>
              </View>
              <QuantityStepper
                quantity={quantities[key] ?? 0}
                onDecrement={() =>
                  setQuantities((prev) => ({
                    ...prev,
                    [key]: Math.max(0, (prev[key] ?? 0) - 1),
                  }))
                }
                onIncrement={() =>
                  setQuantities((prev) => ({
                    ...prev,
                    [key]: Math.min(MAX_QTY, (prev[key] ?? 0) + 1),
                  }))
                }
              />
            </View>
          );
        })}

        <PrimaryButton
          title={saving ? "Saving…" : "Save my picks"}
          loading={saving}
          onPress={() => void onSave()}
        />
        {status ? <AppText variant="caption">{status}</AppText> : null}
        <PrimaryButton
          title="Browse full catalog"
          variant="ghost"
          onPress={() => router.push("/(tabs)")}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, gap: spacing.md },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing.xs,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
});
