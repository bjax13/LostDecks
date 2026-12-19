import { Tabs } from "expo-router";
import { SymbolView } from "expo-symbols";
import { SITE_NAME } from "@/src/brand";
import { colors } from "@/src/theme/colors";

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textSubtle,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
        },
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.text,
        headerTitleStyle: { fontWeight: "700" },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Browse",
          headerTitle: SITE_NAME,
          tabBarIcon: ({ color }) => (
            <SymbolView name={{ ios: "square.grid.2x2" }} tintColor={color} size={24} />
          ),
        }}
      />
      <Tabs.Screen
        name="collection"
        options={{
          title: "Stash",
          tabBarIcon: ({ color }) => (
            <SymbolView name={{ ios: "tray.full" }} tintColor={color} size={24} />
          ),
        }}
      />
      <Tabs.Screen
        name="matches"
        options={{
          title: "Matches",
          tabBarIcon: ({ color }) => (
            <SymbolView name={{ ios: "arrow.left.arrow.right" }} tintColor={color} size={24} />
          ),
        }}
      />
      <Tabs.Screen
        name="account"
        options={{
          title: "Account",
          tabBarIcon: ({ color }) => (
            <SymbolView name={{ ios: "person.circle" }} tintColor={color} size={24} />
          ),
        }}
      />
    </Tabs>
  );
}
