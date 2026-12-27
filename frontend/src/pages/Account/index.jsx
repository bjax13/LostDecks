import { httpsCallable } from "firebase/functions";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { resetPostHogUser } from "../../analytics/posthog.js";
import AuthGuard from "../../components/Auth/AuthGuard";
import InfoBubble from "../../components/InfoBubble.jsx";
import LocationCombobox from "../../components/LocationCombobox.jsx";
import { useAuth } from "../../contexts/AuthContext";
import { useGuestPreview } from "../../contexts/GuestPreviewContext.jsx";
import { functions } from "../../lib/firebase";
import { ACCOUNT_MATCHING_HELP, MATCH_KEEP_HELP } from "../../lib/matchHelpCopy.js";
import {
  locationSelectionForCountry,
  MATCH_COUNTRIES,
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
  subscribeUserPreferences,
  updateUserPreferences,
} from "../../lib/userPreferences";
import { GuestAccountPreview } from "../GuestPreview";
import { matchLaneLabels } from "../Matches/constants";
import "./Account.css";

function AccountPage() {
  const { user, updateDisplayName, logout } = useAuth();
  const { isGuestPreview } = useGuestPreview();
  const navigate = useNavigate();
  const [matchingOptOut, setMatchingOptOut] = useState(DEFAULT_USER_PREFERENCES.matchingOptOut);
  const [matchLanes, setMatchLanes] = useState(() => ({
    ...DEFAULT_USER_PREFERENCES.matchLanes,
  }));
  const [matchKeep, setMatchKeep] = useState(() =>
    normalizeMatchKeep(DEFAULT_USER_PREFERENCES.matchKeep),
  );
  const [matchContactSharing, setMatchContactSharing] = useState(
    DEFAULT_USER_PREFERENCES.matchContactSharing,
  );
  const [tradingEmail, setTradingEmail] = useState(DEFAULT_USER_PREFERENCES.tradingEmail);
  const [discordHandle, setDiscordHandle] = useState(DEFAULT_USER_PREFERENCES.discordHandle);
  const [discordChannel, setDiscordChannel] = useState(DEFAULT_USER_PREFERENCES.discordChannel);
  const [matchCountry, setMatchCountry] = useState("");
  const [matchRegion, setMatchRegion] = useState("");
  const [preferencesLoading, setPreferencesLoading] = useState(true);
  const [preferencesSaving, setPreferencesSaving] = useState(false);
  const [preferencesError, setPreferencesError] = useState(null);
  const [isEditingDisplayName, setIsEditingDisplayName] = useState(false);
  const [displayNameDraft, setDisplayNameDraft] = useState("");
  const [displayNameSaving, setDisplayNameSaving] = useState(false);
  const [displayNameError, setDisplayNameError] = useState(null);
  const [displayNameSaved, setDisplayNameSaved] = useState(false);
  const [tradingEmailError, setTradingEmailError] = useState(null);
  const [discordError, setDiscordError] = useState(null);
  const [contactSharingError, setContactSharingError] = useState(null);
  const [contactSharingResetKey, setContactSharingResetKey] = useState(0);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deleteSubmitting, setDeleteSubmitting] = useState(false);
  const [deleteError, setDeleteError] = useState(null);
  const [discordAppLink, setDiscordAppLink] = useState(null);
  const [discordAppLoading, setDiscordAppLoading] = useState(false);
  const [discordAppError, setDiscordAppError] = useState(null);
  const [discordUnlinking, setDiscordUnlinking] = useState(false);

  useEffect(() => {
    if (!user?.uid) {
      setMatchingOptOut(DEFAULT_USER_PREFERENCES.matchingOptOut);
      setMatchLanes({ ...DEFAULT_USER_PREFERENCES.matchLanes });
      setMatchKeep(normalizeMatchKeep(DEFAULT_USER_PREFERENCES.matchKeep));
      setMatchContactSharing(DEFAULT_USER_PREFERENCES.matchContactSharing);
      setTradingEmail(DEFAULT_USER_PREFERENCES.tradingEmail);
      setDiscordHandle(DEFAULT_USER_PREFERENCES.discordHandle);
      setDiscordChannel(DEFAULT_USER_PREFERENCES.discordChannel);
      setMatchCountry("");
      setMatchRegion("");
      setPreferencesLoading(false);
      setPreferencesError(null);
      setTradingEmailError(null);
      setDiscordError(null);
      setContactSharingError(null);
      return undefined;
    }

    setPreferencesLoading(true);
    setPreferencesError(null);
    setContactSharingError(null);

    const unsubscribe = subscribeUserPreferences(
      user.uid,
      (preferences) => {
        setMatchingOptOut(Boolean(preferences.matchingOptOut));
        setMatchLanes({
          ...DEFAULT_USER_PREFERENCES.matchLanes,
          ...preferences.matchLanes,
        });
        setMatchKeep(normalizeMatchKeep(preferences.matchKeep));
        setMatchContactSharing(preferences.matchContactSharing);
        setTradingEmail(preferences.tradingEmail);
        setDiscordHandle(preferences.discordHandle);
        setDiscordChannel(preferences.discordChannel || DEFAULT_DISCORD_CHANNEL);
        const country = normalizeMatchCountry(preferences.matchCountry);
        setMatchCountry(country);
        setMatchRegion(normalizeMatchRegion(country, preferences.matchRegion));
        setPreferencesLoading(false);
      },
      (err) => {
        console.error("Failed to load user preferences", err);
        setPreferencesError(err);
        setPreferencesLoading(false);
      },
    );

    return () => unsubscribe();
  }, [user?.uid]);

  useEffect(() => {
    if (!user?.uid || !functions) {
      setDiscordAppLink(null);
      setDiscordAppLoading(false);
      return undefined;
    }
    const callable = httpsCallable(functions, "getDiscordLinkStatus");
    setDiscordAppLoading(true);
    setDiscordAppError(null);
    callable()
      .then((result) => {
        const data = /** @type {{ linked?: boolean, discordUsername?: string }} */ (result.data);
        setDiscordAppLink(data?.linked ? data : null);
      })
      .catch((err) => {
        console.error("Failed to load Discord app link status", err);
        setDiscordAppError("Could not load Discord link status.");
      })
      .finally(() => setDiscordAppLoading(false));
  }, [user?.uid]);

  const handleDiscordUnlink = async () => {
    if (!functions) {
      return;
    }
    setDiscordUnlinking(true);
    setDiscordAppError(null);
    try {
      const callable = httpsCallable(functions, "unlinkDiscordAccount");
      await callable();
      setDiscordAppLink(null);
    } catch (err) {
      console.error("Discord unlink failed", err);
      setDiscordAppError(err?.message || "Could not unlink Discord.");
    } finally {
      setDiscordUnlinking(false);
    }
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: reset editor when the signed-in user changes, not when displayName updates after save
  useEffect(() => {
    setIsEditingDisplayName(false);
    setDisplayNameDraft(user?.displayName || "");
    setDisplayNameError(null);
    setDisplayNameSaved(false);
  }, [user?.uid]);

  const startEditingDisplayName = () => {
    setDisplayNameDraft(user?.displayName || "");
    setDisplayNameError(null);
    setDisplayNameSaved(false);
    setIsEditingDisplayName(true);
  };

  const cancelEditingDisplayName = () => {
    setDisplayNameDraft(user?.displayName || "");
    setDisplayNameError(null);
    setIsEditingDisplayName(false);
  };

  const handleDisplayNameSave = async (event) => {
    event.preventDefault();
    const trimmed = displayNameDraft.trim();
    if (!trimmed) {
      setDisplayNameError(new Error("Display name cannot be empty."));
      setDisplayNameSaved(false);
      return;
    }

    if (trimmed === (user?.displayName || "").trim()) {
      setDisplayNameError(null);
      setDisplayNameSaved(false);
      setIsEditingDisplayName(false);
      return;
    }

    setDisplayNameSaving(true);
    setDisplayNameError(null);
    setDisplayNameSaved(false);

    try {
      await updateDisplayName(trimmed);
      setIsEditingDisplayName(false);
      setDisplayNameSaved(true);
    } catch (err) {
      console.error("Failed to update display name", err);
      setDisplayNameError(err);
    } finally {
      setDisplayNameSaving(false);
    }
  };

  const persistPreferences = async (updates, revert) => {
    if (!user?.uid) {
      return;
    }

    setPreferencesSaving(true);
    setPreferencesError(null);

    try {
      await updateUserPreferences(user.uid, updates);
    } catch (err) {
      console.error("Failed to update matching preference", err);
      revert?.();
      setPreferencesError(err);
    } finally {
      setPreferencesSaving(false);
    }
  };

  const handleMatchingToggleChange = async (event) => {
    const nextOptOut = !event.target.checked;
    const previousOptOut = matchingOptOut;
    setMatchingOptOut(nextOptOut);
    await persistPreferences({ matchingOptOut: nextOptOut }, () => {
      setMatchingOptOut(previousOptOut);
    });
  };

  const handleMatchLaneChange = async (laneId, event) => {
    const nextEnabled = event.target.checked;
    const previousLanes = matchLanes;
    const nextLanes = { ...matchLanes, [laneId]: nextEnabled };
    setMatchLanes(nextLanes);
    await persistPreferences({ matchLanes: nextLanes }, () => {
      setMatchLanes(previousLanes);
    });
  };

  const handleMatchCountryChange = async (nextCode) => {
    const next = locationSelectionForCountry(nextCode);
    if (next.matchCountry === matchCountry) {
      return;
    }
    const previousCountry = matchCountry;
    const previousRegion = matchRegion;
    setMatchCountry(next.matchCountry);
    setMatchRegion("");
    await persistPreferences({ matchCountry: next.matchCountry, matchRegion: "" }, () => {
      setMatchCountry(previousCountry);
      setMatchRegion(previousRegion);
    });
  };

  const handleMatchRegionChange = async (nextCode) => {
    const nextRegion = normalizeMatchRegion(matchCountry, nextCode);
    if (nextRegion === matchRegion) {
      return;
    }
    const previousRegion = matchRegion;
    setMatchRegion(nextRegion);
    await persistPreferences({ matchRegion: nextRegion }, () => {
      setMatchRegion(previousRegion);
    });
  };

  const handleMatchKeepChange = async (laneId, nextCount) => {
    if (!MATCH_KEEP_OPTIONS.includes(nextCount) || matchKeep[laneId] === nextCount) {
      return;
    }

    const previousKeep = matchKeep;
    const nextKeep = { ...matchKeep, [laneId]: nextCount };
    setMatchKeep(nextKeep);
    await persistPreferences({ matchKeep: nextKeep }, () => {
      setMatchKeep(previousKeep);
    });
  };

  const rejectIncompleteContactSharing = (previousSharing) => {
    setMatchContactSharing(previousSharing);
    // Remount radios so the browser's unchecked selection cannot stick.
    setContactSharingResetKey((value) => value + 1);
  };

  const handleContactSharingChange = async (event) => {
    const nextSharing = event.target.value;
    const previousSharing = matchContactSharing;

    if (nextSharing === MATCH_CONTACT_SHARING.TRADING_EMAIL) {
      const nextEmail = tradingEmail.trim();
      if (!nextEmail || !isValidTradingEmail(nextEmail)) {
        setTradingEmailError("Enter a trading email before selecting this option.");
        setContactSharingError(
          "Trading email is empty. Fill it in, then choose this option again.",
        );
        setDiscordError(null);
        rejectIncompleteContactSharing(previousSharing);
        return;
      }
    }

    if (nextSharing === MATCH_CONTACT_SHARING.DISCORD) {
      const nextHandle = discordHandle.trim();
      if (!nextHandle) {
        setDiscordError("Enter a Discord name before selecting this option.");
        setContactSharingError(
          "Discord information is incomplete. Add a Discord name, then choose this option again.",
        );
        setTradingEmailError(null);
        rejectIncompleteContactSharing(previousSharing);
        return;
      }
    }

    setContactSharingError(null);
    setTradingEmailError(null);
    setDiscordError(null);
    setMatchContactSharing(nextSharing);
    await persistPreferences({ matchContactSharing: nextSharing }, () => {
      setMatchContactSharing(previousSharing);
    });
  };

  const handleTradingEmailBlur = async () => {
    const nextEmail = tradingEmail.trim();
    setTradingEmail(nextEmail);

    if (!nextEmail) {
      if (matchContactSharing === MATCH_CONTACT_SHARING.TRADING_EMAIL) {
        setTradingEmailError("Enter a trading email before selecting this option.");
        setContactSharingError(
          "Trading email is empty, so Matches will not share contact details until you fill this in and select this option again.",
        );
        setMatchContactSharing(MATCH_CONTACT_SHARING.NONE);
        await persistPreferences({
          tradingEmail: "",
          matchContactSharing: MATCH_CONTACT_SHARING.NONE,
        });
        return;
      }

      setTradingEmailError(null);
      await persistPreferences({ tradingEmail: "" });
      return;
    }

    if (!isValidTradingEmail(nextEmail)) {
      setTradingEmailError("Enter a valid email address.");
      return;
    }

    setTradingEmailError(null);
    if (matchContactSharing === MATCH_CONTACT_SHARING.TRADING_EMAIL) {
      setContactSharingError(null);
    }
    await persistPreferences({ tradingEmail: nextEmail });
  };

  const handleDiscordHandleBlur = async () => {
    const nextHandle = discordHandle.trim();
    setDiscordHandle(nextHandle);

    if (!nextHandle) {
      if (matchContactSharing === MATCH_CONTACT_SHARING.DISCORD) {
        setDiscordError("Enter a Discord name before selecting this option.");
        setContactSharingError(
          "Discord name is empty, so Matches will not share contact details until you add a Discord name and select this option again.",
        );
        setMatchContactSharing(MATCH_CONTACT_SHARING.NONE);
        await persistPreferences({
          discordHandle: "",
          matchContactSharing: MATCH_CONTACT_SHARING.NONE,
        });
        return;
      }

      setDiscordError(null);
      await persistPreferences({ discordHandle: "" });
      return;
    }

    setDiscordError(null);
    if (matchContactSharing === MATCH_CONTACT_SHARING.DISCORD) {
      setContactSharingError(null);
    }
    await persistPreferences({ discordHandle: nextHandle });
  };

  const handleDiscordChannelBlur = async () => {
    const nextChannel = discordChannel.trim() || DEFAULT_DISCORD_CHANNEL;
    setDiscordChannel(nextChannel);
    await persistPreferences({ discordChannel: nextChannel });
  };

  const openDeleteDialog = () => {
    setDeleteConfirmText("");
    setDeleteError(null);
    setDeleteDialogOpen(true);
  };

  const closeDeleteDialog = () => {
    if (deleteSubmitting) {
      return;
    }
    setDeleteDialogOpen(false);
    setDeleteConfirmText("");
    setDeleteError(null);
  };

  const handleDeleteAccount = async (event) => {
    event.preventDefault();
    if (deleteConfirmText !== "DELETE") {
      setDeleteError(new Error("Type DELETE to confirm."));
      return;
    }
    if (!functions) {
      setDeleteError(
        new Error(
          "Account deletion is unavailable because Firebase is not configured in this environment.",
        ),
      );
      return;
    }

    setDeleteSubmitting(true);
    setDeleteError(null);

    try {
      const deleteMyAccount = httpsCallable(functions, "deleteMyAccount");
      await deleteMyAccount({ confirm: "DELETE" });
      resetPostHogUser();
      navigate("/", {
        replace: true,
        state: { flash: "Your account was deleted" },
      });
      try {
        await logout();
      } catch {
        // Auth user is already gone server-side.
      }
    } catch (err) {
      console.error("Failed to delete account", err);
      setDeleteError(err);
      setDeleteSubmitting(false);
    }
  };

  const controlsDisabled = preferencesLoading;
  const regionOptions = subdivisionsForCountry(matchCountry);

  return (
    <AuthGuard fallback={<p>Loading account…</p>}>
      {!user && isGuestPreview ? (
        <GuestAccountPreview />
      ) : (
        <section className="account-page">
          <header className="account-header">
            <h1>Account Settings</h1>
            <p className="account-hint">View and update your account profile.</p>
          </header>

          {user ? (
            <section className="account-section">
              <h2>Profile overview</h2>
              <ul className="account-summary">
                <li>
                  <span className="account-summary-label" id="account-display-name-label">
                    Display name
                  </span>
                  {isEditingDisplayName ? (
                    <form className="account-display-name-form" onSubmit={handleDisplayNameSave}>
                      <input
                        id="account-display-name"
                        type="text"
                        name="displayName"
                        autoComplete="nickname"
                        value={displayNameDraft}
                        onChange={(event) => setDisplayNameDraft(event.target.value)}
                        aria-labelledby="account-display-name-label"
                        disabled={displayNameSaving}
                        required
                      />
                      <button type="submit" disabled={displayNameSaving}>
                        {displayNameSaving ? "Saving…" : "Save"}
                      </button>
                      <button
                        type="button"
                        onClick={cancelEditingDisplayName}
                        disabled={displayNameSaving}
                      >
                        Cancel
                      </button>
                    </form>
                  ) : (
                    <span className="account-display-name">
                      <span>{user.displayName || "Not set"}</span>
                      <button type="button" onClick={startEditingDisplayName}>
                        Edit
                      </button>
                    </span>
                  )}
                </li>
                <li>
                  <span className="account-summary-label">Primary email</span>
                  <span>{user.email}</span>
                </li>
              </ul>
              {displayNameSaving ? <p className="account-status">Saving display name…</p> : null}
              {displayNameSaved ? <p className="account-status">Display name updated.</p> : null}
              {displayNameError ? (
                <p className="account-error">
                  {displayNameError.message || "Could not update display name. Please try again."}
                </p>
              ) : null}
            </section>
          ) : null}

          {user ? (
            <section className="account-section">
              <div className="account-section-heading">
                <h2>Match preferences</h2>
                <InfoBubble label="About matching settings">{ACCOUNT_MATCHING_HELP}</InfoBubble>
              </div>
              <p className="account-hint">
                Control whether your collection is included in trade match discovery.
              </p>
              <label className="account-toggle">
                <input
                  type="checkbox"
                  checked={!matchingOptOut}
                  disabled={controlsDisabled}
                  onChange={handleMatchingToggleChange}
                />
                Include me in Matches
              </label>
              <fieldset
                className="account-match-lanes"
                disabled={controlsDisabled || matchingOptOut}
              >
                <legend className="visually-hidden">Match lanes</legend>
                {MATCH_LANE_IDS.map((laneId) => (
                  <div key={laneId} className="account-lane-row">
                    <label className="account-toggle account-toggle--nested">
                      <input
                        type="checkbox"
                        checked={Boolean(matchLanes[laneId])}
                        onChange={(event) => handleMatchLaneChange(laneId, event)}
                      />
                      {matchLaneLabels[laneId]}
                    </label>
                    <label className="account-keep-control">
                      <span aria-hidden="true">Keep</span>
                      <select
                        aria-label={`Keep ${matchLaneLabels[laneId]}`}
                        value={matchKeep[laneId]}
                        onChange={(event) =>
                          handleMatchKeepChange(laneId, Number(event.target.value))
                        }
                      >
                        {MATCH_KEEP_OPTIONS.map((count) => (
                          <option key={count} value={count}>
                            {count}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                ))}
                <p className="account-hint account-keep-help">{MATCH_KEEP_HELP}</p>
              </fieldset>

              <fieldset className="account-location" disabled={controlsDisabled}>
                <legend>Location for match filters</legend>
                <p className="account-hint">
                  Optional. Used only to filter Matches. Never shown to other collectors.
                </p>
                <div className="account-location-field">
                  <label htmlFor="account-match-country">Country</label>
                  <LocationCombobox
                    id="account-match-country"
                    label="Country"
                    options={MATCH_COUNTRIES}
                    value={matchCountry}
                    onValueChange={handleMatchCountryChange}
                    pinCode="US"
                    disabled={controlsDisabled}
                  />
                </div>
                {regionOptions.length > 0 ? (
                  <div className="account-location-field">
                    <label htmlFor="account-match-region">State/Province</label>
                    <LocationCombobox
                      key={matchCountry}
                      id="account-match-region"
                      label="State/Province"
                      options={regionOptions}
                      value={matchRegion}
                      onValueChange={handleMatchRegionChange}
                      disabled={controlsDisabled}
                    />
                  </div>
                ) : null}
              </fieldset>

              <fieldset
                key={contactSharingResetKey}
                className="account-contact-sharing"
                disabled={controlsDisabled}
              >
                <legend>When something I have matches someone else, share with them…</legend>

                <div className="account-radio-option">
                  <input
                    id="match-contact-none"
                    type="radio"
                    name="matchContactSharing"
                    value={MATCH_CONTACT_SHARING.NONE}
                    checked={matchContactSharing === MATCH_CONTACT_SHARING.NONE}
                    onChange={handleContactSharingChange}
                  />
                  <div className="account-radio-option__body">
                    <label htmlFor="match-contact-none" className="account-radio-option__label">
                      Don't share contact details
                    </label>
                    <span className="account-radio-option__detail">
                      Matches can still see your display name
                    </span>
                  </div>
                </div>

                <div className="account-radio-option">
                  <input
                    id="match-contact-true-email"
                    type="radio"
                    name="matchContactSharing"
                    value={MATCH_CONTACT_SHARING.TRUE_EMAIL}
                    checked={matchContactSharing === MATCH_CONTACT_SHARING.TRUE_EMAIL}
                    onChange={handleContactSharingChange}
                  />
                  <div className="account-radio-option__body">
                    <label
                      htmlFor="match-contact-true-email"
                      className="account-radio-option__label"
                    >
                      My true email
                    </label>
                    <span className="account-radio-option__detail">{user.email || "Not set"}</span>
                  </div>
                </div>

                <div className="account-radio-option">
                  <input
                    id="match-contact-trading-email"
                    type="radio"
                    name="matchContactSharing"
                    value={MATCH_CONTACT_SHARING.TRADING_EMAIL}
                    checked={matchContactSharing === MATCH_CONTACT_SHARING.TRADING_EMAIL}
                    onChange={handleContactSharingChange}
                  />
                  <div className="account-radio-option__body">
                    <div className="account-radio-option__label-row">
                      <label
                        htmlFor="match-contact-trading-email"
                        className="account-radio-option__label"
                      >
                        My trading email
                      </label>
                      <button
                        type="button"
                        className="account-help"
                        title="When a match is found this private email is displayed instead of your true email"
                        aria-label="When a match is found this private email is displayed instead of your true email"
                      >
                        ?
                      </button>
                    </div>
                    <input
                      type="email"
                      className="account-inline-input"
                      value={tradingEmail}
                      maxLength={MAX_TRADING_EMAIL_LENGTH}
                      placeholder="trading@example.com"
                      aria-label="Trading email"
                      onChange={(event) => {
                        setTradingEmail(event.target.value);
                        setTradingEmailError(null);
                        setContactSharingError(null);
                      }}
                      onBlur={handleTradingEmailBlur}
                    />
                    {tradingEmailError ? (
                      <span className="account-field-error">{tradingEmailError}</span>
                    ) : null}
                  </div>
                </div>

                <div className="account-radio-option">
                  <input
                    id="match-contact-discord"
                    type="radio"
                    name="matchContactSharing"
                    value={MATCH_CONTACT_SHARING.DISCORD}
                    checked={matchContactSharing === MATCH_CONTACT_SHARING.DISCORD}
                    onChange={handleContactSharingChange}
                  />
                  <div className="account-radio-option__body">
                    <label htmlFor="match-contact-discord" className="account-radio-option__label">
                      My Discord information
                    </label>
                    <div className="account-discord-fields">
                      <label className="account-discord-field">
                        <span>Discord name</span>
                        <input
                          type="text"
                          className="account-inline-input"
                          value={discordHandle}
                          maxLength={MAX_DISCORD_HANDLE_LENGTH}
                          placeholder="username"
                          aria-label="Discord name"
                          onChange={(event) => {
                            setDiscordHandle(event.target.value);
                            setDiscordError(null);
                            setContactSharingError(null);
                          }}
                          onBlur={handleDiscordHandleBlur}
                        />
                      </label>
                      <label className="account-discord-field">
                        <span>Discord channel</span>
                        <input
                          type="text"
                          className="account-inline-input"
                          value={discordChannel}
                          maxLength={MAX_DISCORD_CHANNEL_LENGTH}
                          placeholder={DEFAULT_DISCORD_CHANNEL}
                          aria-label="Discord channel"
                          onChange={(event) => setDiscordChannel(event.target.value)}
                          onBlur={handleDiscordChannelBlur}
                        />
                      </label>
                    </div>
                    {discordError ? (
                      <span className="account-field-error">{discordError}</span>
                    ) : null}
                  </div>
                </div>
              </fieldset>

              {contactSharingError ? <p className="account-error">{contactSharingError}</p> : null}
              {preferencesLoading ? <p className="account-status">Loading preferences…</p> : null}
              {preferencesSaving ? <p className="account-status">Saving preference…</p> : null}
              {preferencesError ? (
                <p className="account-error">Could not update preferences. Please try again.</p>
              ) : null}
            </section>
          ) : null}

          {user ? (
            <section className="account-section" aria-labelledby="account-discord-app-heading">
              <h2 id="account-discord-app-heading">Discord app</h2>
              <p className="account-hint">
                Link the ShardStash Discord bot to use <code>/stash</code> commands. Run{" "}
                <code>/stash link</code> in Discord, then confirm here.
              </p>
              {discordAppLoading ? <p className="account-status">Checking Discord link…</p> : null}
              {discordAppLink?.linked ? (
                <p className="account-status">
                  Linked to Discord
                  {discordAppLink.discordUsername ? ` (${discordAppLink.discordUsername})` : ""}.
                </p>
              ) : (
                <p className="account-status">Not linked.</p>
              )}
              <div className="account-discord-app-actions">
                <button
                  type="button"
                  onClick={handleDiscordUnlink}
                  disabled={discordUnlinking || !discordAppLink?.linked}
                >
                  {discordUnlinking ? "Unlinking…" : "Unlink Discord"}
                </button>
              </div>
              {discordAppError ? <p className="account-error">{discordAppError}</p> : null}
            </section>
          ) : null}

          {user ? (
            <section className="account-section account-section--danger">
              <h2>Danger zone</h2>
              <p className="account-hint">
                Permanently delete your account, collection data, and match preferences. This cannot
                be undone.
              </p>
              <button type="button" className="account-danger-button" onClick={openDeleteDialog}>
                Delete my account
              </button>
              {deleteDialogOpen ? (
                // biome-ignore lint/a11y/noStaticElementInteractions: backdrop dismisses on pointer click
                // biome-ignore lint/a11y/useKeyWithClickEvents: Escape is not required; Cancel closes
                <div className="account-delete-modal__backdrop" onClick={closeDeleteDialog}>
                  {/* biome-ignore lint/a11y/useKeyWithClickEvents: click only stops backdrop dismiss */}
                  <div
                    className="account-delete-modal"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="account-delete-title"
                    onClick={(event) => event.stopPropagation()}
                  >
                    <h3 id="account-delete-title">Delete your account?</h3>
                    <p className="account-hint">
                      Type <strong>DELETE</strong> to confirm. Your Auth user and Firestore data for
                      this account will be removed.
                    </p>
                    <form className="account-delete-form" onSubmit={handleDeleteAccount}>
                      <label>
                        <span className="visually-hidden">Type DELETE to confirm</span>
                        <input
                          type="text"
                          name="confirmDelete"
                          autoComplete="off"
                          value={deleteConfirmText}
                          onChange={(event) => setDeleteConfirmText(event.target.value)}
                          placeholder="DELETE"
                          disabled={deleteSubmitting}
                          aria-label="Type DELETE to confirm"
                        />
                      </label>
                      <div className="account-delete-actions">
                        <button
                          type="button"
                          onClick={closeDeleteDialog}
                          disabled={deleteSubmitting}
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="account-danger-button"
                          disabled={deleteSubmitting || deleteConfirmText !== "DELETE"}
                        >
                          {deleteSubmitting ? "Deleting…" : "Delete my account"}
                        </button>
                      </div>
                    </form>
                    {deleteError ? (
                      <p className="account-error">
                        {deleteError.message || "Could not delete account. Please try again."}
                      </p>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </section>
          ) : null}
        </section>
      )}
    </AuthGuard>
  );
}

export default AccountPage;
