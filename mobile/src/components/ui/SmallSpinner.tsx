import { ActivityIndicator, StyleSheet, View } from "react-native";
import { colors } from "../../theme/colors";

export function SmallSpinner() {
  return (
    <View style={styles.wrap}>
      <ActivityIndicator color={colors.accent} size="small" style={styles.spinner} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: "flex-start",
    justifyContent: "center",
    minHeight: 32,
    width: 32,
  },
  spinner: {
    maxHeight: 24,
    maxWidth: 24,
  },
});
