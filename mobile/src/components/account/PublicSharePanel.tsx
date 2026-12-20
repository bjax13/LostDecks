import * as Clipboard from "expo-clipboard";
import { type Href, router } from "expo-router";
import type { User } from "firebase/auth";
import { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import { SITE_URL } from "../../brand";
import { buildShareUrl } from "../../collection/isoUftPost";
import { useTradeShare } from "../../hooks/useTradeShare";
import { useUserCollection } from "../../hooks/useUserCollection";
import { getUserFacingError } from "../../lib/userFacingError";
import type { normalizeUserPreferences } from "../../lib/userPreferences";
import { colors, spacing } from "../../theme/colors";

type Prefs = ReturnType<typeof normalizeUserPreferences>;

import { AppText } from "../ui/AppText";
import { PrimaryButton } from "../ui/PrimaryButton";

type Props = {
  user: User;
  preferences: Prefs;
};

export function PublicSharePanel({ user, preferences }: Props) {
  const { entries } = useUserCollection(user.uid);
  const [copyStatus, setCopyStatus] = useState<string | null>(null);

  const shareDisplayName = useMemo(() => {
    const fromProfile = user.displayName?.trim();
    if (fromProfile) return fromProfile;
    const emailLocal = user.email?.split("@")[0]?.trim();
    return emailLocal || "Collector";
  }, [user.displayName, user.email]);

  const publicShareId = preferences.publicShareId;

  const { busy, error, enableShare, refreshShare, revokeShare } = useTradeShare({
    userId: user.uid,
    entries,
    matchKeep: preferences.matchKeep,
    displayName: shareDisplayName,
    discordHandle: preferences.discordHandle,
    region: preferences.matchRegion,
    publicShareId,
  });

  const shareUrl = publicShareId
    ? `${SITE_URL}/t/${encodeURIComponent(publicShareId)}`
    : buildShareUrl({ campaign: "mobile_account" }).split("?")[0];

  const copyLink = async () => {
    if (!publicShareId) return;
    const url = `${SITE_URL}/t/${encodeURIComponent(publicShareId)}`;
    await Clipboard.setStringAsync(url);
    setCopyStatus("Link copied");
    setTimeout(() => setCopyStatus(null), 2500);
  };

  return (
    <View style={styles.card}>
      <AppText variant="label">Public trade list</AppText>
      <AppText variant="caption">
        Share your ISO and UFT lists publicly. Uses the same trade list links as the website
        (shardstash.web.app/t/…).
      </AppText>
      {publicShareId ? (
        <>
          <AppText variant="body" selectable>
            {shareUrl}
          </AppText>
          <PrimaryButton title="Copy link" variant="ghost" onPress={() => void copyLink()} />
          <PrimaryButton
            title="Open in app"
            variant="ghost"
            onPress={() => router.push(`/t/${publicShareId}` as Href)}
          />
          <PrimaryButton
            title={busy ? "Refreshing…" : "Refresh list"}
            onPress={() => void refreshShare()}
            loading={busy}
          />
          <PrimaryButton
            title="Stop sharing"
            variant="ghost"
            onPress={() => void revokeShare()}
            loading={busy}
          />
        </>
      ) : (
        <PrimaryButton
          title={busy ? "Enabling…" : "Enable public trade list"}
          onPress={() => void enableShare()}
          loading={busy}
        />
      )}
      {copyStatus ? <AppText variant="caption">{copyStatus}</AppText> : null}
      {error ? (
        <AppText variant="caption" style={{ color: colors.danger }}>
          {getUserFacingError(error, "Share update failed")}
        </AppText>
      ) : null}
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
  },
});
