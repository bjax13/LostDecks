import { Pressable, StyleSheet, View } from "react-native";
import { categoryLabels, sortOptionsForView } from "../collectibles/constants";
import { colors, spacing } from "../theme/colors";
import { FilterChips } from "./FilterChips";
import { AppText } from "./ui/AppText";

const tradeChips = [
  { value: "all", label: "All trade" },
  { value: "iso", label: "ISO" },
  { value: "uft", label: "UFT" },
  { value: "flagged", label: "Flagged" },
];

const rarityExtra = [
  { value: "all", label: "Any rarity" },
  { value: "none", label: "No rarity" },
];

type Props = {
  categoryFilter: string;
  setCategoryFilter: (v: string) => void;
  storyFilter: string;
  setStoryFilter: (v: string) => void;
  stories: { code: string; title: string }[];
  subCategoryDisabled: boolean;
  rarityFilter: string;
  setRarityFilter: (v: string) => void;
  rarityOptions: string[];
  isPinSubCategory: boolean;
  tradeStatusFilter: string;
  setTradeStatusFilter: (v: string) => void;
  sortField: string;
  setSortField: (v: string) => void;
  sortDirection: string;
  setSortDirection: (v: string) => void;
  onReset: () => void;
};

export function BrowseFilters(props: Props) {
  const categoryChips = [
    { value: "all", label: "All" },
    ...Object.entries(categoryLabels).map(([value, label]) => ({ value, label })),
  ];

  const storyChips = [
    { value: "all", label: "All series" },
    ...props.stories.map((s) => ({ value: s.code, label: s.title })),
  ];

  const rarityChips = [...rarityExtra, ...props.rarityOptions.map((r) => ({ value: r, label: r }))];

  const sortOptions = sortOptionsForView(props.categoryFilter);

  return (
    <View style={styles.wrap}>
      <FilterChips
        chips={categoryChips}
        value={props.categoryFilter}
        onChange={props.setCategoryFilter}
      />
      {!props.subCategoryDisabled ? (
        <FilterChips chips={storyChips} value={props.storyFilter} onChange={props.setStoryFilter} />
      ) : null}
      {!props.isPinSubCategory ? (
        <FilterChips
          chips={rarityChips}
          value={props.rarityFilter}
          onChange={props.setRarityFilter}
        />
      ) : null}
      <FilterChips
        chips={tradeChips}
        value={props.tradeStatusFilter}
        onChange={props.setTradeStatusFilter}
      />
      <View style={styles.sortRow}>
        <AppText variant="caption">Sort</AppText>
        <View style={styles.sortChips}>
          {sortOptions.map((opt) => (
            <Pressable
              key={opt.value}
              accessibilityRole="button"
              onPress={() => props.setSortField(opt.value)}
              style={({ pressed }) => [
                styles.sortChip,
                props.sortField === opt.value && styles.sortChipOn,
                pressed && styles.sortChipPressed,
              ]}
            >
              <AppText variant="caption">{opt.label}</AppText>
            </Pressable>
          ))}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Toggle sort direction"
            onPress={() => props.setSortDirection(props.sortDirection === "asc" ? "desc" : "asc")}
            style={({ pressed }) => [styles.sortChip, pressed && styles.sortChipPressed]}
          >
            <AppText variant="caption">{props.sortDirection === "asc" ? "↑" : "↓"}</AppText>
          </Pressable>
        </View>
      </View>
      <Pressable
        onPress={props.onReset}
        accessibilityRole="button"
        hitSlop={8}
        style={({ pressed }) => pressed && styles.sortChipPressed}
      >
        <AppText variant="caption" style={styles.reset}>
          Reset filters
        </AppText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.xs,
  },
  sortRow: {
    paddingHorizontal: spacing.md,
    gap: spacing.xs,
  },
  sortChips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  sortChip: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: spacing.sm,
    minHeight: 44,
    minWidth: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  sortChipPressed: {
    opacity: 0.85,
  },
  sortChipOn: {
    borderColor: colors.accent,
    backgroundColor: colors.accentMuted,
  },
  reset: {
    paddingHorizontal: spacing.md,
    color: colors.accent,
  },
});
