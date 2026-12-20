import { useMemo, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { buildLocationList, filterLocationOptions, MATCH_COUNTRIES } from "../lib/matchLocations";
import { colors, spacing } from "../theme/colors";
import { AppText } from "./ui/AppText";

type LocationOption = { code: string; name: string };

type Props = {
  label: string;
  options: readonly LocationOption[];
  value: string;
  onChange: (code: string) => void;
  disabled?: boolean;
  pinCode?: string;
};

export function LocationPicker({
  label,
  options,
  value,
  onChange,
  disabled,
  pinCode = "US",
}: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const selectedName = useMemo(() => {
    if (!value) return "Not set";
    return options.find((o) => o.code === value)?.name ?? value;
  }, [options, value]);

  const list = useMemo(
    () => buildLocationList(options, query, { pinCode, clearLabel: "Not set" }),
    [options, query, pinCode],
  );

  return (
    <>
      <Pressable
        accessibilityRole="button"
        disabled={disabled}
        style={[styles.trigger, disabled && styles.disabled]}
        onPress={() => {
          setQuery("");
          setOpen(true);
        }}
      >
        <AppText variant="caption">{label}</AppText>
        <AppText variant="body">{selectedName}</AppText>
      </Pressable>
      <Modal visible={open} animationType="slide" transparent onRequestClose={() => setOpen(false)}>
        <View style={styles.backdrop}>
          <View style={styles.sheet}>
            <AppText variant="title">{label}</AppText>
            <TextInput
              style={styles.search}
              value={query}
              onChangeText={setQuery}
              placeholder="Search…"
              placeholderTextColor={colors.textSubtle}
              autoCorrect={false}
            />
            <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: 360 }}>
              {list.map((option: LocationOption) => (
                <Pressable
                  key={option.code || "__clear__"}
                  style={styles.row}
                  onPress={() => {
                    onChange(option.code);
                    setOpen(false);
                  }}
                >
                  <AppText variant="body">{option.name}</AppText>
                </Pressable>
              ))}
              {filterLocationOptions(options, query, { pinCode }).length === 0 && query ? (
                <AppText variant="caption">No matches</AppText>
              ) : null}
            </ScrollView>
            <Pressable style={styles.close} onPress={() => setOpen(false)}>
              <AppText variant="label">Close</AppText>
            </Pressable>
          </View>
        </View>
      </Modal>
    </>
  );
}

export function CountryPicker(props: Omit<Props, "options">) {
  return <LocationPicker {...props} options={MATCH_COUNTRIES} pinCode="US" />;
}

const styles = StyleSheet.create({
  trigger: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: spacing.sm,
    backgroundColor: colors.surfaceElevated,
    gap: 4,
  },
  disabled: { opacity: 0.5 },
  backdrop: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0,0,0,0.55)",
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    padding: spacing.md,
    gap: spacing.sm,
  },
  search: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    color: colors.text,
    minHeight: 44,
  },
  row: {
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  close: {
    alignSelf: "center",
    padding: spacing.sm,
  },
});
