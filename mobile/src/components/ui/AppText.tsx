import { Text, type TextProps, StyleSheet } from "react-native";
import { colors } from "../../theme/colors";

type Variant = "title" | "subtitle" | "body" | "caption" | "label";

const variantStyles: Record<Variant, object> = {
  title: { fontSize: 22, fontWeight: "700" as const },
  subtitle: { fontSize: 17, fontWeight: "600" as const },
  body: { fontSize: 16, fontWeight: "400" as const },
  caption: { fontSize: 13, fontWeight: "400" as const, color: colors.textSubtle },
  label: { fontSize: 14, fontWeight: "600" as const, color: colors.textMuted },
};

export function AppText({
  variant = "body",
  style,
  ...props
}: TextProps & { variant?: Variant }) {
  return <Text {...props} style={[styles.base, variantStyles[variant], style]} />;
}

const styles = StyleSheet.create({
  base: {
    color: colors.text,
  },
});