import { useEffect, useState } from "react";
import { StyleSheet, Switch, TextInput, View } from "react-native";
import {
  locationSelectionForCountry,
  normalizeMatchCountry,
  normalizeMatchRegion,
  subdivisionsForCountry,
} from "../../lib/matchLocations";
import {
  DEFAULT_DISCORD_CHANNEL,
  DEFAULT_USER_PREFERENCES,
  isValidTradingEmail,
  MATCH_CONTACT_SHARING,
  MATCH_KEEP_OPTIONS,
  MATCH_LANE_IDS,
  MAX_DISCORD_CHANNEL_LENGTH,
  MAX_DISCORD_HANDLE_LENGTH,
  MAX_TRADING_EMAIL_LENGTH,
  normalizeMatchKeep,
  type normalizeUserPreferences,
} from "../../lib/userPreferences";
import { matchLaneLabels } from "../../matches/constants";
import { colors, spacing } from "../../theme/colors";
import { CountryPicker, LocationPicker } from "../LocationPicker";
import { AppText } from "../ui/AppText";
import { PrimaryButton } from "../ui/PrimaryButton";

type Prefs = ReturnType<typeof normalizeUserPreferences>;
type LaneId = "dun" | "foil" | "pins";

type Props = {
  userEmail: string;
  preferences: Prefs;
  loading: boolean;
  saving: boolean;
  save: (updates: Record<string, unknown>) => Promise<void>;
};

export function AccountTradePreferences({ userEmail, preferences, loading, saving, save }: Props) {
  const [matchingOptOut, setMatchingOptOut] = useState(preferences.matchingOptOut);
  const [matchLanes, setMatchLanes] = useState({ ...preferences.matchLanes });
  const [matchKeep, setMatchKeep] = useState(normalizeMatchKeep(preferences.matchKeep));
  const [matchContactSharing, setMatchContactSharing] = useState(preferences.matchContactSharing);
  const [tradingEmail, setTradingEmail] = useState(preferences.tradingEmail);
  const [discordHandle, setDiscordHandle] = useState(preferences.discordHandle);
  const [discordChannel, setDiscordChannel] = useState(preferences.discordChannel);
  const [matchCountry, setMatchCountry] = useState(preferences.matchCountry);
  const [matchRegion, setMatchRegion] = useState(preferences.matchRegion);
  const [tradingEmailError, setTradingEmailError] = useState<string | null>(null);
  const [discordError, setDiscordError] = useState<string | null>(null);
  const [contactSharingError, setContactSharingError] = useState<string | null>(null);

  useEffect(() => {
    setMatchingOptOut(preferences.matchingOptOut);
    setMatchLanes({ ...DEFAULT_USER_PREFERENCES.matchLanes, ...preferences.matchLanes });
    setMatchKeep(normalizeMatchKeep(preferences.matchKeep));
    setMatchContactSharing(preferences.matchContactSharing);
    setTradingEmail(preferences.tradingEmail);
    setDiscordHandle(preferences.discordHandle);
    setDiscordChannel(preferences.discordChannel || DEFAULT_DISCORD_CHANNEL);
    const country = normalizeMatchCountry(preferences.matchCountry);
    setMatchCountry(country);
    setMatchRegion(normalizeMatchRegion(country, preferences.matchRegion));
  }, [preferences]);

  const persist = async (updates: Record<string, unknown>, revert?: () => void) => {
    try {
      await save(updates);
    } catch {
      revert?.();
    }
  };

  const regionOptions = subdivisionsForCountry(matchCountry);
  const controlsDisabled = loading || saving;

  const onMatchingToggle = async (included: boolean) => {
    const nextOptOut = !included;
    const prev = matchingOptOut;
    setMatchingOptOut(nextOptOut);
    await persist({ matchingOptOut: nextOptOut }, () => setMatchingOptOut(prev));
  };

  const onLaneToggle = async (laneId: LaneId, enabled: boolean) => {
    const prev = matchLanes;
    const next = { ...matchLanes, [laneId]: enabled };
    setMatchLanes(next);
    await persist({ matchLanes: next }, () => setMatchLanes(prev));
  };

  const onKeepChange = async (laneId: LaneId, count: number) => {
    if (!MATCH_KEEP_OPTIONS.includes(count) || matchKeep[laneId] === count) return;
    const prev = matchKeep;
    const next = { ...matchKeep, [laneId]: count };
    setMatchKeep(next);
    await persist({ matchKeep: next }, () => setMatchKeep(prev));
  };

  const onCountryChange = async (code: string) => {
    const next = locationSelectionForCountry(code);
    if (next.matchCountry === matchCountry) return;
    const prevCountry = matchCountry;
    const prevRegion = matchRegion;
    setMatchCountry(next.matchCountry);
    setMatchRegion("");
    await persist({ matchCountry: next.matchCountry, matchRegion: "" }, () => {
      setMatchCountry(prevCountry);
      setMatchRegion(prevRegion);
    });
  };

  const onRegionChange = async (code: string) => {
    const nextRegion = normalizeMatchRegion(matchCountry, code);
    if (nextRegion === matchRegion) return;
    const prev = matchRegion;
    setMatchRegion(nextRegion);
    await persist({ matchRegion: nextRegion }, () => setMatchRegion(prev));
  };

  const onContactSharing = async (nextSharing: string) => {
    const previous = matchContactSharing;
    if (nextSharing === MATCH_CONTACT_SHARING.TRADING_EMAIL) {
      const nextEmail = tradingEmail.trim();
      if (!nextEmail || !isValidTradingEmail(nextEmail)) {
        setTradingEmailError("Enter a valid trading email first.");
        setContactSharingError("Trading email is empty or invalid.");
        setMatchContactSharing(previous);
        return;
      }
    }
    if (nextSharing === MATCH_CONTACT_SHARING.DISCORD && !discordHandle.trim()) {
      setDiscordError("Enter a Discord name first.");
      setContactSharingError("Discord name is required.");
      setMatchContactSharing(previous);
      return;
    }
    setContactSharingError(null);
    setTradingEmailError(null);
    setDiscordError(null);
    setMatchContactSharing(nextSharing);
    await persist({ matchContactSharing: nextSharing }, () => setMatchContactSharing(previous));
  };

  const onTradingEmailBlur = async () => {
    const nextEmail = tradingEmail.trim();
    setTradingEmail(nextEmail);
    if (!nextEmail) {
      if (matchContactSharing === MATCH_CONTACT_SHARING.TRADING_EMAIL) {
        setMatchContactSharing(MATCH_CONTACT_SHARING.NONE);
        await persist({ tradingEmail: "", matchContactSharing: MATCH_CONTACT_SHARING.NONE });
      } else {
        await persist({ tradingEmail: "" });
      }
      return;
    }
    if (!isValidTradingEmail(nextEmail)) {
      setTradingEmailError("Enter a valid email address.");
      return;
    }
    setTradingEmailError(null);
    await persist({ tradingEmail: nextEmail });
  };

  const onDiscordBlur = async () => {
    const nextHandle = discordHandle.trim();
    setDiscordHandle(nextHandle);
    if (!nextHandle) {
      if (matchContactSharing === MATCH_CONTACT_SHARING.DISCORD) {
        setMatchContactSharing(MATCH_CONTACT_SHARING.NONE);
        await persist({ discordHandle: "", matchContactSharing: MATCH_CONTACT_SHARING.NONE });
      } else {
        await persist({ discordHandle: "" });
      }
      return;
    }
    setDiscordError(null);
    await persist({ discordHandle: nextHandle });
  };

  const onDiscordChannelBlur = async () => {
    const nextChannel = discordChannel.trim() || DEFAULT_DISCORD_CHANNEL;
    setDiscordChannel(nextChannel);
    await persist({ discordChannel: nextChannel });
  };

  return (
    <View style={styles.card}>
      <AppText variant="label">Match preferences</AppText>
      <View style={styles.row}>
        <AppText variant="body">Include me in Matches</AppText>
        <Switch
          value={!matchingOptOut}
          disabled={controlsDisabled}
          onValueChange={(v) => void onMatchingToggle(v)}
          trackColor={{ true: colors.accent }}
        />
      </View>

      {(MATCH_LANE_IDS as readonly LaneId[]).map((laneId) => (
        <View key={laneId} style={styles.laneRow}>
          <View style={styles.row}>
            <AppText variant="body">{matchLaneLabels[laneId]}</AppText>
            <Switch
              value={Boolean(matchLanes[laneId])}
              disabled={controlsDisabled || matchingOptOut}
              onValueChange={(v) => void onLaneToggle(laneId, v)}
              trackColor={{ true: colors.accent }}
            />
          </View>
          <View style={styles.keepRow}>
            <AppText variant="caption">Keep</AppText>
            {MATCH_KEEP_OPTIONS.map((count) => (
              <PrimaryButton
                key={count}
                title={String(count)}
                variant={matchKeep[laneId] === count ? "primary" : "ghost"}
                onPress={() => void onKeepChange(laneId, count)}
              />
            ))}
          </View>
        </View>
      ))}
      <AppText variant="caption">
        You're looking until you hit this number. Only copies above it are tradeable.
      </AppText>

      <AppText variant="label">Location (match filters only)</AppText>
      <CountryPicker
        label="Country"
        value={matchCountry}
        onChange={(code) => void onCountryChange(code)}
        disabled={controlsDisabled}
      />
      {regionOptions.length > 0 ? (
        <LocationPicker
          label="State/Province"
          options={regionOptions}
          value={matchRegion}
          onChange={(code) => void onRegionChange(code)}
          disabled={controlsDisabled}
        />
      ) : null}

      <AppText variant="label">Contact sharing on Matches</AppText>
      <RadioRow
        label="Don't share contact details"
        selected={matchContactSharing === MATCH_CONTACT_SHARING.NONE}
        onPress={() => void onContactSharing(MATCH_CONTACT_SHARING.NONE)}
        disabled={controlsDisabled}
      />
      <RadioRow
        label="My true email"
        detail={userEmail || "Not set"}
        selected={matchContactSharing === MATCH_CONTACT_SHARING.TRUE_EMAIL}
        onPress={() => void onContactSharing(MATCH_CONTACT_SHARING.TRUE_EMAIL)}
        disabled={controlsDisabled}
      />
      <RadioRow
        label="My trading email"
        selected={matchContactSharing === MATCH_CONTACT_SHARING.TRADING_EMAIL}
        onPress={() => void onContactSharing(MATCH_CONTACT_SHARING.TRADING_EMAIL)}
        disabled={controlsDisabled}
      />
      <TextInput
        style={styles.input}
        value={tradingEmail}
        onChangeText={(t) => {
          setTradingEmail(t);
          setTradingEmailError(null);
        }}
        onBlur={() => void onTradingEmailBlur()}
        placeholder="trading@example.com"
        placeholderTextColor={colors.textSubtle}
        maxLength={MAX_TRADING_EMAIL_LENGTH}
        keyboardType="email-address"
        autoCapitalize="none"
        editable={!controlsDisabled}
      />
      {tradingEmailError ? (
        <AppText variant="caption" style={styles.error}>
          {tradingEmailError}
        </AppText>
      ) : null}

      <RadioRow
        label="My Discord information"
        selected={matchContactSharing === MATCH_CONTACT_SHARING.DISCORD}
        onPress={() => void onContactSharing(MATCH_CONTACT_SHARING.DISCORD)}
        disabled={controlsDisabled}
      />
      <TextInput
        style={styles.input}
        value={discordHandle}
        onChangeText={(t) => {
          setDiscordHandle(t);
          setDiscordError(null);
        }}
        onBlur={() => void onDiscordBlur()}
        placeholder="Discord name"
        placeholderTextColor={colors.textSubtle}
        maxLength={MAX_DISCORD_HANDLE_LENGTH}
        editable={!controlsDisabled}
      />
      <TextInput
        style={styles.input}
        value={discordChannel}
        onChangeText={setDiscordChannel}
        onBlur={() => void onDiscordChannelBlur()}
        placeholder={DEFAULT_DISCORD_CHANNEL}
        placeholderTextColor={colors.textSubtle}
        maxLength={MAX_DISCORD_CHANNEL_LENGTH}
        editable={!controlsDisabled}
      />
      {discordError ? (
        <AppText variant="caption" style={styles.error}>
          {discordError}
        </AppText>
      ) : null}
      {contactSharingError ? (
        <AppText variant="caption" style={styles.error}>
          {contactSharingError}
        </AppText>
      ) : null}
    </View>
  );
}

function RadioRow({
  label,
  detail,
  selected,
  onPress,
  disabled,
}: {
  label: string;
  detail?: string;
  selected: boolean;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <View style={styles.radioRow}>
      <PrimaryButton
        title={`${selected ? "●" : "○"} ${label}`}
        variant="ghost"
        onPress={onPress}
        disabled={disabled}
      />
      {detail ? <AppText variant="caption">{detail}</AppText> : null}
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
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  laneRow: { gap: spacing.xs },
  keepRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs, flexWrap: "wrap" },
  input: {
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    color: colors.text,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    minHeight: 44,
  },
  radioRow: { gap: 2 },
  error: { color: colors.danger },
});
