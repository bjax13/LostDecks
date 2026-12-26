import { Tabs } from "expo-router";
import { ActivityIndicator, Platform, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SITE_NAME } from "@/src/brand";
import { TabBarIcon } from "@/src/components/TabBarIcon";
import { useWebHydrated } from "@/src/hooks/useWebHydrated";
import { colors } from "@/src/theme/colors";

export default function TabLayout() {
  const hydrated = useWebHydrated();
  const insets = useSafeAreaInsets();
  const tabBarBottomPad = Platform.OS === "web" ? 10 : Math.max(insets.bottom, 6);
  const tabBarContentHeight = Platform.OS === "web" ? 58 : 50;
  const tabBarHeight = tabBarContentHeight + tabBarBottomPad;

  if (!hydrated) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: colors.background,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <ActivityIndicator color={colors.accent} size="large" />
      </View>
    );
  }

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textSubtle,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          borderTopWidth: 1,
          height: tabBarHeight,
          paddingBottom: tabBarBottomPad,
          paddingTop: Platform.OS === "web" ? 6 : 4,
        },
        tabBarItemStyle: {
          height: tabBarContentHeight,
          paddingVertical: 0,
          justifyContent: "center",
        },
        tabBarIconStyle: { marginBottom: 0 },
        tabBarLabelStyle: {
          fontSize: 10,
          lineHeight: 12,
          fontWeight: "600",
          marginTop: 2,
          marginBottom: 0,
        },
        tabBarAllowFontScaling: false,
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.text,
        headerTitleStyle: { fontWeight: "700", color: colors.text },
        headerShadowVisible: false,
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Browse",
          headerTitle: SITE_NAME,
          tabBarIcon: ({ color }) => <TabBarIcon name="browse" color={color} />,
        }}
      />
      <Tabs.Screen
        name="collection"
        options={{
          title: "Stash",
          tabBarIcon: ({ color }) => <TabBarIcon name="stash" color={color} />,
        }}
      />
      <Tabs.Screen
        name="matches"
        options={{
          title: "Matches",
          tabBarIcon: ({ color }) => <TabBarIcon name="matches" color={color} />,
        }}
      />
      <Tabs.Screen
        name="account"
        options={{
          title: "Account",
          tabBarIcon: ({ color }) => <TabBarIcon name="account" color={color} />,
        }}
      />
    </Tabs>
  );
}
