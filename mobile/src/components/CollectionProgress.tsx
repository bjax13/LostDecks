import { StyleSheet, View } from "react-native";
import { datasetMeta } from "../data/collectibles";
import { colors, spacing } from "../theme/colors";
import { AppText } from "./ui/AppText";

function ProgressRow({
  label,
  owned,
  total,
  percent,
}: {
  label: string;
  owned: number;
  total: number;
  percent: number;
}) {
  return (
    <View style={styles.row}>
      <View style={styles.rowHeader}>
        <AppText variant="caption">{label}</AppText>
        <AppText variant="caption">
          {owned}/{total} ({percent}%)
        </AppText>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${percent}%` }]} />
      </View>
    </View>
  );
}

export function CollectionProgress({
  summary,
}: {
  summary: ReturnType<
    typeof import("../collectibles/collectionSummary").summarizeRawCollectionEntries
  >;
}) {
  if (!summary) return null;

  const overallPct = Math.round(summary.completionRate * 100);

  return (
    <View style={styles.card}>
      <AppText variant="subtitle">Collection progress</AppText>
      <AppText variant="caption">
        {summary.uniqueCardCount} unique cards · {summary.uniquePinCount} pins ·{" "}
        {summary.totalQuantity} total copies · {summary.isoCount} ISO · {summary.uftCount} UFT
      </AppText>
      <ProgressRow
        label="Overall card completion"
        owned={summary.uniqueCardCount}
        total={datasetMeta?.totalUniqueCards ?? summary.uniqueCardCount}
        percent={overallPct}
      />
      {summary.progressBreakdowns.pins.map((item) => (
        <ProgressRow
          key={item.key}
          label={item.label}
          owned={item.owned}
          total={item.total}
          percent={item.percent}
        />
      ))}
      {summary.progressBreakdowns.heralds.map((item) => (
        <ProgressRow
          key={item.key}
          label={item.label}
          owned={item.owned}
          total={item.total}
          percent={item.percent}
        />
      ))}
      {summary.progressBreakdowns.stories.slice(0, 3).map((story) => (
        <View key={story.code} style={styles.storyBlock}>
          <AppText variant="label">{story.title}</AppText>
          {story.items.slice(0, 2).map((item) => (
            <ProgressRow
              key={item.key}
              label={item.label}
              owned={item.owned}
              total={item.total}
              percent={item.percent}
            />
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.sm,
    marginHorizontal: spacing.md,
    marginBottom: spacing.sm,
  },
  row: {
    gap: 4,
  },
  rowHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  track: {
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.cardPlaceholder,
    overflow: "hidden",
  },
  fill: {
    height: "100%",
    backgroundColor: colors.accent,
    borderRadius: 4,
  },
  storyBlock: {
    marginTop: spacing.xs,
    gap: 4,
  },
});
