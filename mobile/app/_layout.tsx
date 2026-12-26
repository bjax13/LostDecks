import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { Platform } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import "react-native-reanimated";
import { PostHogScreenviews } from "@/src/analytics/PostHogScreenviews";
import { initPostHog } from "@/src/analytics/posthog";
import { PendingPicksApplier } from "@/src/components/PendingPicksApplier";
import { AuthProvider } from "@/src/contexts/AuthContext";
import { colors } from "@/src/theme/colors";

export { ErrorBoundary } from "expo-router";

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  useEffect(() => {
    initPostHog();
    void SplashScreen.hideAsync();
    if (Platform.OS === "web" && typeof document !== "undefined") {
      document.documentElement.style.backgroundColor = colors.background;
      document.body.style.backgroundColor = colors.background;
    }
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.background }}>
      <SafeAreaProvider>
        <AuthProvider>
          <PostHogScreenviews />
          <StatusBar style="light" />
          <PendingPicksApplier />
          <Stack
            screenOptions={{
              headerStyle: { backgroundColor: colors.surface },
              headerTintColor: colors.text,
              headerTitleStyle: { fontWeight: "600" },
              contentStyle: { backgroundColor: colors.background },
            }}
          >
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="collectible/[id]" options={{ title: "Collectible" }} />
            <Stack.Screen name="auth/login" options={{ title: "Sign in", presentation: "modal" }} />
            <Stack.Screen name="getting-started" options={{ title: "Getting started" }} />
            <Stack.Screen name="photo-import" options={{ title: "Photo import" }} />
            <Stack.Screen name="t/[shareId]" options={{ title: "Trade list" }} />
          </Stack>
        </AuthProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
