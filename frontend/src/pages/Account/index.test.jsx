import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ACCOUNT_MATCHING_HELP, MATCH_KEEP_HELP } from "../../lib/matchHelpCopy.js";
import { TestMemoryRouter } from "../../test/router.jsx";

const mockUseAuth = vi.hoisted(() => vi.fn());
const mockUseGuestPreview = vi.hoisted(() => vi.fn());
const mockSubscribeUserPreferences = vi.hoisted(() => vi.fn());
const mockUpdateUserPreferences = vi.hoisted(() => vi.fn());
const mockHttpsCallable = vi.hoisted(() => vi.fn());
const mockDeleteMyAccount = vi.hoisted(() => vi.fn());
const mockGetDiscordLinkStatus = vi.hoisted(() => vi.fn());
const mockUnlinkDiscordAccount = vi.hoisted(() => vi.fn());
const mockResetPostHogUser = vi.hoisted(() => vi.fn());
const mockLogout = vi.hoisted(() => vi.fn());

vi.mock("../../contexts/AuthContext", () => ({
  useAuth: mockUseAuth,
}));

vi.mock("../../contexts/GuestPreviewContext.jsx", () => ({
  useGuestPreview: mockUseGuestPreview,
}));

vi.mock("../../components/Auth/AuthGuard", () => ({
  default: ({ children, fallback }) => {
    const { loading } = mockUseAuth();
    return loading ? fallback : children;
  },
}));

vi.mock("firebase/functions", () => ({
  httpsCallable: mockHttpsCallable,
}));

vi.mock("../../lib/firebase", () => ({
  functions: {},
}));

vi.mock("../../analytics/posthog.js", () => ({
  resetPostHogUser: mockResetPostHogUser,
}));

vi.mock("../../lib/userPreferences", () => ({
  DEFAULT_DISCORD_CHANNEL: "Sanderson Collectors Guild",
  DEFAULT_USER_PREFERENCES: {
    matchingOptOut: false,
    matchLanes: { dun: true, foil: true, pins: true },
    matchKeep: { dun: 1, foil: 1, pins: 1 },
    matchContactSharing: "none",
    tradingEmail: "",
    discordHandle: "",
    discordChannel: "Sanderson Collectors Guild",
  },
  MATCH_KEEP_OPTIONS: [1, 2, 3],
  normalizeMatchKeep: (value) => {
    const source = value && typeof value === "object" ? value : {};
    const count = (entry) => (entry === 1 || entry === 2 || entry === 3 ? entry : 1);
    return { dun: count(source.dun), foil: count(source.foil), pins: count(source.pins) };
  },
  MATCH_CONTACT_SHARING: {
    NONE: "none",
    TRUE_EMAIL: "trueEmail",
    TRADING_EMAIL: "tradingEmail",
    DISCORD: "discord",
  },
  MATCH_LANE_IDS: ["dun", "foil", "pins"],
  MAX_TRADING_EMAIL_LENGTH: 320,
  MAX_DISCORD_HANDLE_LENGTH: 100,
  MAX_DISCORD_CHANNEL_LENGTH: 100,
  isValidTradingEmail: (value) =>
    typeof value === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()),
  subscribeUserPreferences: mockSubscribeUserPreferences,
  updateUserPreferences: mockUpdateUserPreferences,
}));

import AccountPage from "./index.jsx";

const MOCK_USER = {
  uid: "abc-123",
  displayName: "Jane Doe",
  email: "jane@example.com",
};

const mockUpdateDisplayName = vi.hoisted(() => vi.fn());

function renderAccountPage(initialEntries = ["/account"]) {
  return render(
    <TestMemoryRouter initialEntries={initialEntries}>
      <AccountPage />
    </TestMemoryRouter>,
  );
}

describe("AccountPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUpdateDisplayName.mockResolvedValue(undefined);
    mockLogout.mockResolvedValue(undefined);
    mockDeleteMyAccount.mockResolvedValue({ data: { deleted: true } });
    mockGetDiscordLinkStatus.mockResolvedValue({
      data: { linked: true, discordUsername: "kaladin" },
    });
    mockUnlinkDiscordAccount.mockResolvedValue({ data: { unlinked: true } });
    mockHttpsCallable.mockImplementation((_functions, name) => {
      if (name === "getDiscordLinkStatus") {
        return mockGetDiscordLinkStatus;
      }
      if (name === "unlinkDiscordAccount") {
        return mockUnlinkDiscordAccount;
      }
      return mockDeleteMyAccount;
    });
    mockUseGuestPreview.mockReturnValue({ isGuestPreview: false });
    mockUseAuth.mockReturnValue({
      user: MOCK_USER,
      loading: false,
      updateDisplayName: mockUpdateDisplayName,
      logout: mockLogout,
    });
    mockSubscribeUserPreferences.mockImplementation((_uid, onNext) => {
      onNext({
        matchingOptOut: false,
        matchLanes: { dun: true, foil: true, pins: true },
        matchContactSharing: "trueEmail",
        tradingEmail: "",
        discordHandle: "",
        discordChannel: "Sanderson Collectors Guild",
      });
      return () => {};
    });
    mockUpdateUserPreferences.mockResolvedValue(undefined);
  });

  // ── Rendering / AuthGuard integration ──────────────────────────────────

  it("shows the loading fallback while auth is loading", () => {
    mockUseAuth.mockReturnValue({ user: null, loading: true });
    renderAccountPage();
    expect(screen.getByText("Loading account…")).toBeInTheDocument();
  });

  it("shows the guest account preview when preview is active", () => {
    mockUseAuth.mockReturnValue({ user: null, loading: false });
    mockUseGuestPreview.mockReturnValue({ isGuestPreview: true });
    renderAccountPage();
    expect(screen.getByRole("heading", { name: "Account Settings" })).toBeInTheDocument();
    expect(screen.getByText("Guest")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /delete account/i })).not.toBeInTheDocument();
  });

  it("renders the page header and hint when authenticated", () => {
    renderAccountPage();
    expect(screen.getByRole("heading", { name: "Account Settings" })).toBeInTheDocument();
    expect(screen.getByText(/view and update your account profile/i)).toBeInTheDocument();
  });

  it("renders within an account-page section", () => {
    const { container } = renderAccountPage();
    const accountPage = container.querySelector(".account-page");
    expect(accountPage).toBeInTheDocument();
    expect(accountPage).toHaveClass("account-page");
  });

  // ── Profile overview ────────────────────────────────────────────────────

  it("displays the user display name and email", () => {
    renderAccountPage();
    expect(screen.getByText("Jane Doe")).toBeInTheDocument();
    expect(screen.getAllByText("jane@example.com").length).toBeGreaterThanOrEqual(1);
  });

  it("renders the Profile overview heading when user exists", () => {
    renderAccountPage();
    expect(screen.getByRole("heading", { name: "Profile overview" })).toBeInTheDocument();
  });

  it("renders profile summary with Display name and Primary email labels", () => {
    renderAccountPage();
    expect(screen.getByText("Display name")).toBeInTheDocument();
    expect(screen.getByText("Primary email")).toBeInTheDocument();
  });

  it('shows "Not set" when the user has no displayName', () => {
    mockUseAuth.mockReturnValue({
      user: { ...MOCK_USER, displayName: null },
      loading: false,
    });
    renderAccountPage();
    expect(
      within(screen.getByText("Display name").closest("li")).getByText("Not set"),
    ).toBeInTheDocument();
  });

  it('shows "Not set" when displayName is an empty string', () => {
    mockUseAuth.mockReturnValue({
      user: { ...MOCK_USER, displayName: "" },
      loading: false,
    });
    renderAccountPage();
    expect(
      within(screen.getByText("Display name").closest("li")).getByText("Not set"),
    ).toBeInTheDocument();
  });

  it("hides profile overview when user is null", () => {
    mockUseAuth.mockReturnValue({ user: null, loading: false });
    renderAccountPage();
    expect(screen.queryByText("Profile overview")).not.toBeInTheDocument();
  });

  it("renders the match preferences toggle", () => {
    renderAccountPage();
    expect(screen.getByRole("heading", { name: "Match preferences" })).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Include me in Matches" })).toBeChecked();
  });

  it("exposes matching help copy from an info bubble near match preferences", async () => {
    const user = userEvent.setup();
    renderAccountPage();

    const trigger = screen.getByRole("button", { name: "About matching settings" });
    expect(trigger).toBeInTheDocument();
    expect(screen.getByText(ACCOUNT_MATCHING_HELP)).not.toBeVisible();

    await user.click(trigger);

    expect(screen.getByText(ACCOUNT_MATCHING_HELP)).toBeVisible();
  });

  it("defaults match lane checkboxes to checked when participating", () => {
    renderAccountPage();

    expect(screen.getByRole("checkbox", { name: "Dun cards" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Foil cards" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Pins" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Dun cards" })).toBeEnabled();
    expect(screen.getByRole("checkbox", { name: "Foil cards" })).toBeEnabled();
    expect(screen.getByRole("checkbox", { name: "Pins" })).toBeEnabled();
  });

  it("disables lane checkboxes when the collector is excluded from matching", () => {
    mockSubscribeUserPreferences.mockImplementation((_uid, onNext) => {
      onNext({
        matchingOptOut: true,
        matchLanes: { dun: true, foil: false, pins: true },
        matchContactSharing: "trueEmail",
        tradingEmail: "",
        discordHandle: "",
        discordChannel: "Sanderson Collectors Guild",
      });
      return () => {};
    });

    renderAccountPage();

    expect(screen.getByRole("checkbox", { name: "Include me in Matches" })).not.toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Dun cards" })).toBeDisabled();
    expect(screen.getByRole("checkbox", { name: "Foil cards" })).toBeDisabled();
    expect(screen.getByRole("checkbox", { name: "Pins" })).toBeDisabled();
    expect(screen.getByRole("checkbox", { name: "Foil cards" })).not.toBeChecked();
  });

  it("persists a lane toggle when participating", async () => {
    const user = userEvent.setup();
    renderAccountPage();

    await user.click(screen.getByRole("checkbox", { name: "Dun cards" }));

    expect(mockUpdateUserPreferences).toHaveBeenCalledWith("abc-123", {
      matchLanes: { dun: false, foil: true, pins: true },
    });
    expect(screen.getByRole("checkbox", { name: "Dun cards" })).not.toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Foil cards" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Pins" })).toBeChecked();
  });

  it("defaults each lane keep to 1 and shares one help line", () => {
    renderAccountPage();

    for (const laneName of ["Dun cards", "Foil cards", "Pins"]) {
      const checkbox = screen.getByRole("checkbox", { name: laneName });
      const keep = screen.getByRole("combobox", { name: `Keep ${laneName}` });
      expect(checkbox.closest(".account-lane-row")).toContainElement(keep);
      expect(keep).toHaveValue("1");
      expect(
        within(keep)
          .getAllByRole("option")
          .map((option) => option.textContent),
      ).toEqual(["1", "2", "3"]);
    }

    expect(screen.getByText(MATCH_KEEP_HELP)).toBeInTheDocument();
  });

  it("persists a per-lane keep change", async () => {
    const user = userEvent.setup();
    renderAccountPage();

    const dunKeep = screen.getByRole("combobox", { name: "Keep Dun cards" });
    await user.selectOptions(dunKeep, "2");

    expect(mockUpdateUserPreferences).toHaveBeenCalledWith("abc-123", {
      matchKeep: { dun: 2, foil: 1, pins: 1 },
    });
    expect(dunKeep).toHaveValue("2");
    expect(screen.getByRole("combobox", { name: "Keep Foil cards" })).toHaveValue("1");
  });

  it("loads a saved keep above 1", () => {
    mockSubscribeUserPreferences.mockImplementation((_uid, onNext) => {
      onNext({
        matchingOptOut: false,
        matchLanes: { dun: true, foil: true, pins: true },
        matchKeep: { dun: 1, foil: 3, pins: 2 },
        matchContactSharing: "trueEmail",
        tradingEmail: "",
        discordHandle: "",
        discordChannel: "Sanderson Collectors Guild",
      });
      return () => {};
    });

    renderAccountPage();

    expect(screen.getByRole("combobox", { name: "Keep Foil cards" })).toHaveValue("3");
    expect(screen.getByRole("combobox", { name: "Keep Pins" })).toHaveValue("2");
    expect(screen.getByRole("combobox", { name: "Keep Dun cards" })).toHaveValue("1");
  });

  it("disables keep controls while excluded from matching", async () => {
    const user = userEvent.setup();
    mockSubscribeUserPreferences.mockImplementation((_uid, onNext) => {
      onNext({
        matchingOptOut: true,
        matchLanes: { dun: true, foil: true, pins: true },
        matchKeep: { dun: 1, foil: 1, pins: 1 },
        matchContactSharing: "trueEmail",
        tradingEmail: "",
        discordHandle: "",
        discordChannel: "Sanderson Collectors Guild",
      });
      return () => {};
    });

    renderAccountPage();

    const pinsKeep = screen.getByRole("combobox", { name: "Keep Pins" });
    expect(pinsKeep).toBeDisabled();
    await user.selectOptions(pinsKeep, "3");

    expect(mockUpdateUserPreferences).not.toHaveBeenCalled();
    expect(pinsKeep).toHaveValue("1");
  });

  it("does not persist lane changes while excluded from matching", async () => {
    const user = userEvent.setup();
    mockSubscribeUserPreferences.mockImplementation((_uid, onNext) => {
      onNext({
        matchingOptOut: true,
        matchLanes: { dun: true, foil: true, pins: true },
        matchContactSharing: "trueEmail",
        tradingEmail: "",
        discordHandle: "",
        discordChannel: "Sanderson Collectors Guild",
      });
      return () => {};
    });

    renderAccountPage();
    await user.click(screen.getByRole("checkbox", { name: "Pins" }));

    expect(mockUpdateUserPreferences).not.toHaveBeenCalled();
    expect(screen.getByRole("checkbox", { name: "Pins" })).toBeChecked();
  });

  it("persists the toggle when changed", async () => {
    const user = userEvent.setup();
    renderAccountPage();

    await user.click(screen.getByRole("checkbox", { name: "Include me in Matches" }));

    expect(mockUpdateUserPreferences).toHaveBeenCalledTimes(1);
    expect(mockUpdateUserPreferences).toHaveBeenCalledWith("abc-123", { matchingOptOut: true });
  });

  it("lets a signed-in user edit and save a new display name", async () => {
    mockUpdateDisplayName.mockImplementation(async (name) => {
      mockUseAuth.mockReturnValue({
        user: { ...MOCK_USER, displayName: name },
        loading: false,
        updateDisplayName: mockUpdateDisplayName,
      });
    });
    const user = userEvent.setup();
    renderAccountPage();

    await user.click(screen.getByRole("button", { name: "Edit" }));
    const input = screen.getByRole("textbox", { name: "Display name" });
    await user.clear(input);
    await user.type(input, "Jane Smith");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(mockUpdateDisplayName).toHaveBeenCalledWith("Jane Smith");
    expect(screen.getByText("Jane Smith")).toBeInTheDocument();
    expect(screen.getByText("Display name updated.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Edit" })).toBeInTheDocument();
  });

  it("cancels display name editing without saving", async () => {
    const user = userEvent.setup();
    renderAccountPage();

    await user.click(screen.getByRole("button", { name: "Edit" }));
    const input = screen.getByRole("textbox", { name: "Display name" });
    await user.clear(input);
    await user.type(input, "Someone Else");
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(mockUpdateDisplayName).not.toHaveBeenCalled();
    expect(screen.getByText("Jane Doe")).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "Display name" })).not.toBeInTheDocument();
  });

  it("does not call updateDisplayName when the name is unchanged", async () => {
    const user = userEvent.setup();
    renderAccountPage();

    await user.click(screen.getByRole("button", { name: "Edit" }));
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(mockUpdateDisplayName).not.toHaveBeenCalled();
    expect(screen.getByText("Jane Doe")).toBeInTheDocument();
    expect(screen.queryByText("Display name updated.")).not.toBeInTheDocument();
  });

  it("rejects a blank display name without saving", async () => {
    const user = userEvent.setup();
    renderAccountPage();

    await user.click(screen.getByRole("button", { name: "Edit" }));
    const input = screen.getByRole("textbox", { name: "Display name" });
    await user.clear(input);
    await user.type(input, "   ");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(mockUpdateDisplayName).not.toHaveBeenCalled();
    expect(screen.getByText("Display name cannot be empty.")).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Display name" })).toBeInTheDocument();
  });

  it("keeps the editor open when saving the display name fails", async () => {
    mockUpdateDisplayName.mockRejectedValue(new Error("network"));
    const user = userEvent.setup();
    vi.spyOn(console, "error").mockImplementation(() => {});
    renderAccountPage();

    await user.click(screen.getByRole("button", { name: "Edit" }));
    const input = screen.getByRole("textbox", { name: "Display name" });
    await user.clear(input);
    await user.type(input, "Jane Smith");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("network")).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Display name" })).toBeInTheDocument();
  });

  it("lets a user set a display name when none is stored", async () => {
    mockUseAuth.mockReturnValue({
      user: { ...MOCK_USER, displayName: null },
      loading: false,
      updateDisplayName: mockUpdateDisplayName,
    });
    mockUpdateDisplayName.mockImplementation(async (name) => {
      mockUseAuth.mockReturnValue({
        user: { ...MOCK_USER, displayName: name },
        loading: false,
        updateDisplayName: mockUpdateDisplayName,
      });
    });
    const user = userEvent.setup();
    renderAccountPage();

    expect(
      within(screen.getByText("Display name").closest("li")).getByText("Not set"),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Edit" }));
    await user.type(screen.getByRole("textbox", { name: "Display name" }), "Collector");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(mockUpdateDisplayName).toHaveBeenCalledWith("Collector");
    expect(screen.getByText("Collector")).toBeInTheDocument();
    expect(screen.getByText("Display name updated.")).toBeInTheDocument();
  });

  it("renders contact sharing radios with inline trading and discord fields", () => {
    renderAccountPage();

    expect(
      screen.getByText(/When something I have matches someone else, share with them/i),
    ).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "My true email" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Don't share contact details" })).not.toBeChecked();
    expect(screen.getByRole("radio", { name: "My trading email" })).not.toBeChecked();
    expect(screen.getByRole("radio", { name: "My Discord information" })).not.toBeChecked();
    expect(screen.getByLabelText("Trading email")).toBeInTheDocument();
    expect(screen.getByLabelText("Discord name")).toBeInTheDocument();
    expect(screen.getByLabelText("Discord channel")).toHaveValue("Sanderson Collectors Guild");
    expect(
      screen.getByLabelText(
        "When a match is found this private email is displayed instead of your true email",
      ),
    ).toBeInTheDocument();
  });

  it("blocks selecting trading email or discord when those fields are empty", async () => {
    const user = userEvent.setup();
    renderAccountPage();

    await user.click(screen.getByRole("radio", { name: "My trading email" }));

    expect(screen.getByRole("radio", { name: "My true email" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "My trading email" })).not.toBeChecked();
    expect(
      screen.getByText("Trading email is empty. Fill it in, then choose this option again."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Enter a trading email before selecting this option."),
    ).toBeInTheDocument();
    expect(mockUpdateUserPreferences).not.toHaveBeenCalledWith("abc-123", {
      matchContactSharing: "tradingEmail",
    });

    await user.click(screen.getByRole("radio", { name: "My Discord information" }));

    expect(screen.getByRole("radio", { name: "My true email" })).toBeChecked();
    expect(
      screen.getByText(
        "Discord information is incomplete. Add a Discord name, then choose this option again.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Enter a Discord name before selecting this option."),
    ).toBeInTheDocument();
    expect(mockUpdateUserPreferences).not.toHaveBeenCalledWith("abc-123", {
      matchContactSharing: "discord",
    });
  });

  it("persists contact sharing preference and inline field values", async () => {
    const user = userEvent.setup();
    renderAccountPage();

    const tradingEmailInput = screen.getByLabelText("Trading email");
    await user.clear(tradingEmailInput);
    await user.type(tradingEmailInput, "trade@example.com");
    await user.tab();

    expect(mockUpdateUserPreferences).toHaveBeenCalledWith("abc-123", {
      tradingEmail: "trade@example.com",
    });

    await user.click(screen.getByRole("radio", { name: "My trading email" }));
    expect(mockUpdateUserPreferences).toHaveBeenCalledWith("abc-123", {
      matchContactSharing: "tradingEmail",
    });

    const discordNameInput = screen.getByLabelText("Discord name");
    await user.clear(discordNameInput);
    await user.type(discordNameInput, "kaladin");
    await user.tab();

    expect(mockUpdateUserPreferences).toHaveBeenCalledWith("abc-123", {
      discordHandle: "kaladin",
    });

    await user.click(screen.getByRole("radio", { name: "My Discord information" }));
    expect(mockUpdateUserPreferences).toHaveBeenCalledWith("abc-123", {
      matchContactSharing: "discord",
    });
  });

  it("lets a user stop sharing contact details", async () => {
    const user = userEvent.setup();
    renderAccountPage();

    await user.click(screen.getByRole("radio", { name: "Don't share contact details" }));

    expect(screen.getByRole("radio", { name: "Don't share contact details" })).toBeChecked();
    expect(mockUpdateUserPreferences).toHaveBeenCalledWith("abc-123", {
      matchContactSharing: "none",
    });
  });

  it("defaults contact sharing to no email until the user chooses a method", () => {
    mockSubscribeUserPreferences.mockImplementation((_uid, onNext) => {
      onNext({
        matchingOptOut: false,
        matchLanes: { dun: true, foil: true, pins: true },
        matchContactSharing: "none",
        tradingEmail: "",
        discordHandle: "",
        discordChannel: "Sanderson Collectors Guild",
      });
      return () => {};
    });

    renderAccountPage();

    expect(screen.getByRole("radio", { name: "Don't share contact details" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "My true email" })).not.toBeChecked();
  });

  it("saves a cleared trading email without changing sharing when another method is selected", async () => {
    const user = userEvent.setup();
    mockSubscribeUserPreferences.mockImplementation((_uid, onNext) => {
      onNext({
        matchingOptOut: false,
        matchLanes: { dun: true, foil: true, pins: true },
        matchContactSharing: "trueEmail",
        tradingEmail: "trade@example.com",
        discordHandle: "",
        discordChannel: "Sanderson Collectors Guild",
      });
      return () => {};
    });

    renderAccountPage();

    await user.clear(screen.getByLabelText("Trading email"));
    await user.tab();

    expect(screen.getByRole("radio", { name: "My true email" })).toBeChecked();
    expect(mockUpdateUserPreferences).toHaveBeenCalledWith("abc-123", {
      tradingEmail: "",
    });
  });

  it("rejects an invalid trading email on blur", async () => {
    const user = userEvent.setup();
    renderAccountPage();

    const tradingEmailInput = screen.getByLabelText("Trading email");
    await user.clear(tradingEmailInput);
    await user.type(tradingEmailInput, "not-an-email");
    await user.tab();

    expect(screen.getByText("Enter a valid email address.")).toBeInTheDocument();
    expect(mockUpdateUserPreferences).not.toHaveBeenCalledWith("abc-123", {
      tradingEmail: "not-an-email",
    });
  });

  it("restores the default Discord channel when the channel field is cleared", async () => {
    const user = userEvent.setup();
    renderAccountPage();

    const channelInput = screen.getByLabelText("Discord channel");
    await user.clear(channelInput);
    await user.tab();

    expect(channelInput).toHaveValue("Sanderson Collectors Guild");
    expect(mockUpdateUserPreferences).toHaveBeenCalledWith("abc-123", {
      discordChannel: "Sanderson Collectors Guild",
    });
  });

  it("resets sharing to no contact details when the selected trading email is cleared", async () => {
    const user = userEvent.setup();
    mockSubscribeUserPreferences.mockImplementation((_uid, onNext) => {
      onNext({
        matchingOptOut: false,
        matchLanes: { dun: true, foil: true, pins: true },
        matchContactSharing: "tradingEmail",
        tradingEmail: "trade@example.com",
        discordHandle: "kaladin",
        discordChannel: "Sanderson Collectors Guild",
      });
      return () => {};
    });

    renderAccountPage();

    expect(screen.getByRole("radio", { name: "My trading email" })).toBeChecked();

    await user.clear(screen.getByLabelText("Trading email"));
    await user.tab();

    expect(screen.getByRole("radio", { name: "Don't share contact details" })).toBeChecked();
    expect(mockUpdateUserPreferences).toHaveBeenCalledWith("abc-123", {
      tradingEmail: "",
      matchContactSharing: "none",
    });
    expect(
      screen.getByText(
        "Trading email is empty, so Matches will not share contact details until you fill this in and select this option again.",
      ),
    ).toBeInTheDocument();
  });

  it("resets sharing to no contact details when the selected Discord name is cleared", async () => {
    const user = userEvent.setup();
    mockSubscribeUserPreferences.mockImplementation((_uid, onNext) => {
      onNext({
        matchingOptOut: false,
        matchLanes: { dun: true, foil: true, pins: true },
        matchContactSharing: "discord",
        tradingEmail: "",
        discordHandle: "kaladin",
        discordChannel: "Sanderson Collectors Guild",
      });
      return () => {};
    });

    renderAccountPage();

    expect(screen.getByRole("radio", { name: "My Discord information" })).toBeChecked();

    await user.clear(screen.getByLabelText("Discord name"));
    await user.tab();

    expect(screen.getByRole("radio", { name: "Don't share contact details" })).toBeChecked();
    expect(mockUpdateUserPreferences).toHaveBeenCalledWith("abc-123", {
      discordHandle: "",
      matchContactSharing: "none",
    });
  });

  it("deletes the account after typing DELETE and calls the callable", async () => {
    const user = userEvent.setup();
    renderAccountPage();

    expect(screen.getByRole("heading", { name: "Danger zone" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Delete my account" }));

    const dialog = screen.getByRole("dialog", { name: "Delete your account?" });
    const confirmInput = within(dialog).getByLabelText("Type DELETE to confirm");
    const confirmButton = within(dialog).getByRole("button", { name: "Delete my account" });
    expect(confirmButton).toBeDisabled();

    await user.type(confirmInput, "DELETE");
    expect(confirmButton).toBeEnabled();
    await user.click(confirmButton);

    expect(mockHttpsCallable).toHaveBeenCalledWith({}, "deleteMyAccount");
    expect(mockDeleteMyAccount).toHaveBeenCalledWith({ confirm: "DELETE" });
    expect(mockResetPostHogUser).toHaveBeenCalled();
    expect(mockLogout).toHaveBeenCalled();
  });

  it("shows an inline error when account deletion fails", async () => {
    const user = userEvent.setup();
    mockDeleteMyAccount.mockRejectedValueOnce(new Error("Nope"));
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    renderAccountPage();

    await user.click(screen.getByRole("button", { name: "Delete my account" }));
    const dialog = screen.getByRole("dialog", { name: "Delete your account?" });
    await user.type(within(dialog).getByLabelText("Type DELETE to confirm"), "DELETE");
    await user.click(within(dialog).getByRole("button", { name: "Delete my account" }));

    expect(within(dialog).getByText("Nope")).toBeInTheDocument();
    expect(mockLogout).not.toHaveBeenCalled();
    errSpy.mockRestore();
  });

  function locationField(label) {
    return screen.getByRole("combobox", { name: label });
  }

  async function chooseLocation(user, label, optionName) {
    const field = locationField(label);
    await user.click(field);
    const list = screen.getByRole("listbox");
    await user.click(within(list).getByRole("option", { name: optionName }));
    return field;
  }

  it("filters locations, saves list codes only, and clears state when the country changes", async () => {
    const user = userEvent.setup();
    renderAccountPage();

    const country = locationField("Country");
    expect(country).toHaveValue("");
    expect(country).toHaveAttribute("placeholder", "Not set");
    expect(screen.queryByLabelText("State/Province")).not.toBeInTheDocument();

    await user.click(country);
    const openCountries = within(screen.getByRole("listbox")).getAllByRole("option");
    expect(openCountries[0]).toHaveTextContent("United States");
    expect(openCountries[1]).toHaveTextContent("Not set");
    expect(openCountries[2]).toHaveTextContent("Afghanistan");

    await user.type(country, "cAn");
    const filtered = within(screen.getByRole("listbox")).getAllByRole("option");
    expect(filtered.map((option) => option.textContent)).toEqual([
      "Canada",
      "Central African Republic",
      "Dominican Republic",
      "Vatican City",
    ]);
    await user.click(filtered[0]);
    expect(country).toHaveValue("Canada");
    expect(mockUpdateUserPreferences).toHaveBeenCalledWith("abc-123", {
      matchCountry: "CA",
      matchRegion: "",
    });

    await user.type(country, "Narnia");
    await user.tab();
    expect(country).toHaveValue("Canada");
    expect(mockUpdateUserPreferences).not.toHaveBeenCalledWith("abc-123", {
      matchCountry: "Narnia",
      matchRegion: "",
    });

    const province = locationField("State/Province");
    await user.click(province);
    await user.type(province, "ont");
    await user.click(screen.getByRole("option", { name: "Ontario" }));
    expect(province).toHaveValue("Ontario");
    expect(mockUpdateUserPreferences).toHaveBeenCalledWith("abc-123", { matchRegion: "CA-ON" });

    await chooseLocation(user, "Country", "United States");
    expect(mockUpdateUserPreferences).toHaveBeenCalledWith("abc-123", {
      matchCountry: "US",
      matchRegion: "",
    });
    const usState = locationField("State/Province");
    expect(usState).toHaveValue("");
    await user.click(usState);
    const stateList = within(screen.getByRole("listbox"));
    expect(stateList.getByRole("option", { name: "Utah" })).toBeInTheDocument();
    expect(stateList.getByRole("option", { name: "District of Columbia" })).toBeInTheDocument();
    expect(stateList.queryByRole("option", { name: "Ontario" })).not.toBeInTheDocument();
    await user.type(usState, "ut");
    await user.click(screen.getByRole("option", { name: "Utah" }));
    expect(usState).toHaveValue("Utah");
    expect(mockUpdateUserPreferences).toHaveBeenCalledWith("abc-123", { matchRegion: "US-UT" });

    await chooseLocation(user, "Country", "Australia");
    expect(locationField("State/Province")).toHaveValue("");
    await user.click(locationField("State/Province"));
    const australiaList = within(screen.getByRole("listbox"));
    expect(australiaList.queryByRole("option", { name: "Utah" })).not.toBeInTheDocument();
    expect(australiaList.getByRole("option", { name: "Victoria" })).toBeInTheDocument();

    await chooseLocation(user, "Country", "United Kingdom");
    await user.click(locationField("State/Province"));
    expect(
      within(screen.getByRole("listbox")).getByRole("option", {
        name: "Scotland",
      }),
    ).toBeInTheDocument();

    await chooseLocation(user, "Country", "France");
    expect(screen.queryByLabelText("State/Province")).not.toBeInTheDocument();
    expect(mockUpdateUserPreferences).toHaveBeenCalledWith("abc-123", {
      matchCountry: "FR",
      matchRegion: "",
    });

    await chooseLocation(user, "Country", "Not set");
    expect(country).toHaveValue("");
    expect(screen.queryByLabelText("State/Province")).not.toBeInTheDocument();
    expect(mockUpdateUserPreferences).toHaveBeenLastCalledWith("abc-123", {
      matchCountry: "",
      matchRegion: "",
    });
  });

  it("keeps a saved state when the same country is chosen again", async () => {
    const user = userEvent.setup();
    mockSubscribeUserPreferences.mockImplementation((_uid, onNext) => {
      onNext({
        matchingOptOut: false,
        matchLanes: { dun: true, foil: true, pins: true },
        matchContactSharing: "trueEmail",
        tradingEmail: "",
        discordHandle: "",
        discordChannel: "Sanderson Collectors Guild",
        matchCountry: "US",
        matchRegion: "US-UT",
      });
      return () => {};
    });

    renderAccountPage();

    expect(locationField("Country")).toHaveValue("United States");
    expect(locationField("State/Province")).toHaveValue("Utah");

    await chooseLocation(user, "Country", "United States");
    expect(mockUpdateUserPreferences).not.toHaveBeenCalled();
    expect(locationField("State/Province")).toHaveValue("Utah");
  });

  it("loads a saved country and state", () => {
    mockSubscribeUserPreferences.mockImplementation((_uid, onNext) => {
      onNext({
        matchingOptOut: false,
        matchLanes: { dun: true, foil: true, pins: true },
        matchContactSharing: "trueEmail",
        tradingEmail: "",
        discordHandle: "",
        discordChannel: "Sanderson Collectors Guild",
        matchCountry: "US",
        matchRegion: "US-CA",
      });
      return () => {};
    });

    renderAccountPage();

    expect(locationField("Country")).toHaveValue("United States");
    expect(locationField("State/Province")).toHaveValue("California");
  });

  it("shows Discord app link status and unlinks on request", async () => {
    const user = userEvent.setup();
    renderAccountPage();

    expect(await screen.findByText(/linked to discord \(kaladin\)/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /unlink discord/i }));
    expect(mockUnlinkDiscordAccount).toHaveBeenCalled();
    expect(await screen.findByText(/^not linked\./i)).toBeInTheDocument();
  });
});
