import { Tabs } from "expo-router";
import { ActivityIndicator, View } from "react-native";
import { SITE_NAME } from "@/src/brand";
import { TabBarIcon } from "@/src/components/TabBarIcon";
import { useWebHydrated } from "@/src/hooks/useWebHydrated";
import { colors } from "@/src/theme/colors";

export default function TabLayout() {
  const hydrated = useWebHydrated();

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
        },
        tabBarLabelStyle: { fontSize: 12, fontWeight: "600" },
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
