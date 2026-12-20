import { StyleSheet, View } from "react-native";
import { colors, spacing } from "../../theme/colors";

const SKELETON_ROW_IDS = [
  "row-a",
  "row-b",
  "row-c",
  "row-d",
  "row-e",
  "row-f",
  "row-g",
  "row-h",
] as const;

export function ListRowSkeleton({ rows = 4 }: { rows?: number }) {
  const rowIds = SKELETON_ROW_IDS.slice(0, Math.min(rows, SKELETON_ROW_IDS.length));
  return (
    <View style={styles.wrap} accessibilityRole="progressbar" accessibilityLabel="Loading list">
      {rowIds.map((rowId) => (
        <View key={rowId} style={styles.row}>
          <View style={styles.thumb} />
          <View style={styles.lines}>
            <View style={[styles.line, styles.lineTitle]} />
            <View style={[styles.line, styles.lineSub]} />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  row: {
    flexDirection: "row",
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  thumb: {
    width: 64,
    height: 64,
    borderRadius: 10,
    backgroundColor: colors.cardPlaceholder,
  },
  lines: {
    flex: 1,
    justifyContent: "center",
    gap: spacing.sm,
  },
  line: {
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.cardPlaceholder,
  },
  lineTitle: {
    width: "72%",
  },
  lineSub: {
    width: "48%",
    opacity: 0.7,
  },
});
