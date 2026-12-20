import * as Linking from "expo-linking";
import { Modal, Pressable, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  SITE_FEEDBACK_CONTACTS,
  SITE_FEEDBACK_EMAIL,
  SITE_FEEDBACK_MAILTO,
  SITE_FEEDBACK_PLACES,
} from "../lib/siteFeedback";
import { colors, spacing } from "../theme/colors";
import { AppText } from "./ui/AppText";
import { PrimaryButton } from "./ui/PrimaryButton";

type Props = {
  visible: boolean;
  onClose: () => void;
};

export function FeedbackModal({ visible, onClose }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close feedback">
        <Pressable
          style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}
          onPress={(e) => e.stopPropagation()}
        >
          <AppText variant="title">Send site feedback</AppText>
          <AppText variant="body">
            Product and site feedback (bugs and ideas), not trade match contact.
          </AppText>
          <PrimaryButton
            title={`Email ${SITE_FEEDBACK_EMAIL}`}
            variant="ghost"
            onPress={() => void Linking.openURL(SITE_FEEDBACK_MAILTO)}
          />
          <AppText variant="body">
            Discord: ping {SITE_FEEDBACK_CONTACTS[0]} or {SITE_FEEDBACK_CONTACTS[1]} in{" "}
            {SITE_FEEDBACK_PLACES[0]} or {SITE_FEEDBACK_PLACES[1]}.
          </AppText>
          <PrimaryButton title="Close" onPress={onClose} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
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
});
