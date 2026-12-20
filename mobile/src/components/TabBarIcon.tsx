import { SymbolView } from "expo-symbols";
import { type ColorValue, Platform, StyleSheet } from "react-native";
import { AppText } from "./ui/AppText";

const webGlyphs = {
  browse: "⊞",
  stash: "◫",
  matches: "⇄",
  account: "◎",
} as const;

type TabKey = keyof typeof webGlyphs;

export function TabBarIcon({ name, color }: { name: TabKey; color: ColorValue }) {
  if (Platform.OS === "web") {
    return (
      <AppText style={[styles.webIcon, color != null ? { color } : null]}>
        {webGlyphs[name]}
      </AppText>
    );
  }

  const ios = {
    browse: "square.grid.2x2",
    stash: "tray.full",
    matches: "arrow.left.arrow.right",
    account: "person.circle",
  } as const;

  return <SymbolView name={{ ios: ios[name] }} tintColor={color} size={24} />;
}

const styles = StyleSheet.create({
  webIcon: {
    fontSize: 20,
    lineHeight: 22,
    fontWeight: "600",
  },
});
