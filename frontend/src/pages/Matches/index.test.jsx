import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MATCHES_KEEP_TIP, MATCHES_PAGE_HELP } from "../../lib/matchHelpCopy.js";
import { MATCH_LOCATION_FILTER_NOTICE } from "../../lib/matchLocationFilter.js";
import { TestMemoryRouter } from "../../test/router.jsx";

const mockUseAuth = vi.hoisted(() => vi.fn());
const mockUseGuestPreview = vi.hoisted(() => vi.fn());
const mockUseTradeMatches = vi.hoisted(() => vi.fn());
const mockGetSkuRecord = vi.hoisted(() => vi.fn());
const mockSubscribeUserPreferences = vi.hoisted(() => vi.fn());
const mockCaptureEvent = vi.hoisted(() => vi.fn());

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

vi.mock("../../data/collectibles", () => ({
  collectiblesIndex: [],
  datasetStories: [],
  getSkuRecord: mockGetSkuRecord,
  isRetiredPinId: () => false,
}));

vi.mock("./hooks/useTradeMatches", () => ({
  useTradeMatches: mockUseTradeMatches,
}));

vi.mock("../../lib/userPreferences", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    subscribeUserPreferences: (...args) => mockSubscribeUserPreferences(...args),
  };
});

vi.mock("../../analytics/posthog.js", () => ({
  captureEvent: (...args) => mockCaptureEvent(...args),
}));

vi.mock("./components/MatchesWelcomeShare.jsx", () => ({
  default: () => <button type="button">Share your list</button>,
}));

vi.mock("./components/MatchesEmptyActions.jsx", () => ({
  default: () => <div data-testid="matches-empty-actions">Empty actions</div>,
}));

import MatchesPage from "./index.jsx";

function renderMatches(path = "/matches") {
  return render(
    <TestMemoryRouter initialEntries={[path]}>
      <MatchesPage />
    </TestMemoryRouter>,
  );
}

function testerLanes() {
  return [
    {
      id: "dun",
      theyCanSend: [{ skuId: "LT24-HLD-01-DUN", owned: 2, extras: 1 }],
      youCanSend: [
        { skuId: "LT24-ELS-01-DUN", owned: 3, extras: 2 },
        { skuId: "LT24-CHM-01-DUN", owned: 2, extras: 1 },
      ],
    },
    {
      id: "pins",
      theyCanSend: [{ skuId: "PIN-CF-02", owned: 2, extras: 1 }],
      youCanSend: [{ skuId: "PIN-CF-01", owned: 2, extras: 1 }],
    },
  ];
}

function skuCard(skuId, displayName) {
  const finish = skuId.includes("FOIL") ? "FOIL" : skuId.includes("DUN") ? "DUN" : null;
  return {
    skuId,
    finish,
    cardId: skuId,
    card: {
      id: skuId,
      displayName,
      searchTokens: `${displayName} ${skuId}`.toLowerCase(),
    },
  };
}

function defaultMatchesHook(overrides = {}) {
  return {
    cacheAgeSeconds: null,
    callerOptedOut: false,
    canGoNext: false,
    canGoPrevious: false,
    error: null,
    goToNextPage: vi.fn(),
    goToPreviousPage: vi.fn(),
    hasMore: false,
    isUsingCachedResult: false,
    loading: false,
    matches: [
      {
        userId: "user-2",
        displayName: "Lost Tester 2",
        contact: {
          method: "trueEmail",
          email: "two@example.com",
          usedFallback: false,
          fallbackReason: null,
        },
        lanes: testerLanes(),
      },
    ],
    nextCursor: null,
    pageIndex: 1,
    pageSize: 20,
    refreshAvailableInSeconds: 0,
    reload: vi.fn(),
    showRefreshCountdown: false,
    totalOnPage: 1,
    ...overrides,
  };
}

describe("MatchesPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    mockUseAuth.mockReturnValue({
      user: { uid: "me", displayName: "Me", email: "me@example.com" },
      loading: false,
    });
    mockUseGuestPreview.mockReturnValue({ isGuestPreview: false });
    mockGetSkuRecord.mockImplementation((skuId) => {
      const names = {
        "LT24-HLD-01-DUN": "Jezrien",
        "LT24-ELS-01-DUN": "Elsecaller #01",
        "LT24-CHM-01-DUN": "The Chasmfriends get a Pet! #01",
        "PIN-CF-02": "Howlerina",
        "PIN-CF-01": "Shredhead",
        "SKU-2": "SKU-2",
        "SKU-1": "SKU-1",
      };
      return skuCard(skuId, names[skuId] ?? skuId);
    });
    mockUseTradeMatches.mockReturnValue(defaultMatchesHook());
    mockSubscribeUserPreferences.mockImplementation((_uid, onNext) => {
      onNext?.({ matchLanes: { dun: true, foil: true, pins: true } });
      return () => {};
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("shows the guest matches preview when preview is active", () => {
    mockUseAuth.mockReturnValue({ user: null, loading: false });
    mockUseGuestPreview.mockReturnValue({ isGuestPreview: true });
    renderMatches();
    expect(screen.getByRole("heading", { name: "Matches" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "No reciprocal matches yet" })).toBeInTheDocument();
    expect(mockUseTradeMatches).not.toHaveBeenCalled();
  });

  it("renders the hook error message including cooldown copy", () => {
    mockUseTradeMatches.mockReturnValue(
      defaultMatchesHook({
        matches: [],
        error: new Error("You're refreshing too fast, try again in a few seconds"),
      }),
    );

    renderMatches();

    expect(
      screen.getByText("You're refreshing too fast, try again in a few seconds"),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  });

  it("captures matches_viewed once for a fresh successful load", () => {
    renderMatches();

    expect(mockCaptureEvent).toHaveBeenCalledWith("matches_viewed", {
      matchCount: 1,
      callerOptedOut: false,
      pageIndex: 1,
    });
    expect(mockCaptureEvent).toHaveBeenCalledTimes(1);
  });

  it("does not capture matches_viewed for cached results", () => {
    mockUseTradeMatches.mockReturnValue(
      defaultMatchesHook({
        isUsingCachedResult: true,
        cacheAgeSeconds: 5,
        showRefreshCountdown: true,
        refreshAvailableInSeconds: 25,
      }),
    );

    renderMatches();

    expect(mockCaptureEvent).not.toHaveBeenCalled();
  });

  it("shows only Pins when the payload has a pins-only reciprocal lane", () => {
    mockUseTradeMatches.mockReturnValue(
      defaultMatchesHook({
        matches: [
          {
            userId: "user-2",
            displayName: "Lost Tester 2",
            contact: {
              method: "trueEmail",
              email: "two@example.com",
              usedFallback: false,
              fallbackReason: null,
            },
            lanes: [
              {
                id: "pins",
                theyCanSend: [{ skuId: "PIN-CF-02", owned: 2, extras: 1 }],
                youCanSend: [{ skuId: "PIN-CF-01", owned: 2, extras: 1 }],
              },
            ],
          },
        ],
      }),
    );

    renderMatches();

    expect(screen.getByRole("heading", { name: "Lost Tester 2" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Pins" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Dun cards" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Foil cards" })).not.toBeInTheDocument();
  });

  it("exposes matching help copy from an info bubble next to the heading", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderMatches();

    const trigger = screen.getByRole("button", { name: "How matching works" });
    expect(trigger).toBeInTheDocument();
    expect(screen.getByText(MATCHES_PAGE_HELP)).not.toBeVisible();

    await user.click(trigger);

    expect(screen.getByText(MATCHES_PAGE_HELP)).toBeVisible();
  });

  it("shows one pile-matching flag tag when both ISO and UFT apply", () => {
    mockUseTradeMatches.mockReturnValue(
      defaultMatchesHook({
        matches: [
          {
            userId: "user-2",
            displayName: "Lost Tester 2",
            contact: {
              method: "trueEmail",
              email: "two@example.com",
              usedFallback: false,
              fallbackReason: null,
            },
            lanes: [
              {
                id: "foil",
                theyCanSend: [
                  {
                    skuId: "LT24-CHM-01-FOIL",
                    owned: 1,
                    extras: 1,
                    tradeFlags: ["uft", "iso"],
                  },
                ],
                youCanSend: [
                  {
                    skuId: "LT24-ELS-01-FOIL",
                    owned: 2,
                    extras: 1,
                    tradeFlags: ["iso"],
                  },
                ],
              },
            ],
          },
        ],
      }),
    );
    mockGetSkuRecord.mockImplementation((skuId) =>
      skuCard(skuId, skuId.includes("CHM") ? "The Chasmfriends get a Pet! #01" : "Elsecaller #01"),
    );

    renderMatches();

    expect(screen.getByText("They can send you · ISO · UFT")).toBeInTheDocument();
    expect(screen.getByText("You can send them · ISO")).toBeInTheDocument();
    expect(screen.queryByText("You can send them · UFT")).not.toBeInTheDocument();
    expect(screen.queryByText("They can send you · ISO")).not.toBeInTheDocument();
  });

  it("renders a person card with dun and pin piles and no sentence rows", () => {
    renderMatches();

    expect(screen.getByRole("heading", { name: "Matches" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Lost Tester 2" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Dun cards" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Pins" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Foil cards" })).not.toBeInTheDocument();
    expect(screen.getByText("Jezrien (DUN)")).toBeInTheDocument();
    expect(screen.getByText(MATCHES_KEEP_TIP)).toBeInTheDocument();
    expect(screen.queryByText(/2\+/)).not.toBeInTheDocument();
    expect(screen.getAllByText("1 for trade").length).toBe(2);
    expect(screen.getByText("Elsecaller #01 (DUN)")).toBeInTheDocument();
    expect(screen.getByText("you own 3 · offer 2")).toBeInTheDocument();
    expect(screen.getAllByText("you own 2 · offer 1").length).toBe(2);
    expect(screen.queryByText(/owned \d/)).not.toBeInTheDocument();
    expect(screen.getByText("The Chasmfriends get a Pet! #01 (DUN)")).toBeInTheDocument();
    expect(screen.getByText("Howlerina")).toBeInTheDocument();
    expect(screen.getByText("Shredhead")).toBeInTheDocument();
    expect(screen.queryByText(/is available for trade for your/i)).not.toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Lost Tester 2" }).closest("details"),
    ).toHaveAttribute("open");
    expect(screen.getByText("Contact Lost Tester 2")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Copy email" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Email" })).toHaveAttribute(
      "href",
      "mailto:two%40example.com",
    );
  });

  it("collapses one counterparty group without affecting another", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    mockUseTradeMatches.mockReturnValue(
      defaultMatchesHook({
        matches: [
          {
            userId: "user-2",
            displayName: "Lost Tester 2",
            contact: {
              method: "trueEmail",
              email: "two@example.com",
              usedFallback: false,
              fallbackReason: null,
            },
            lanes: testerLanes(),
          },
          {
            userId: "user-3",
            displayName: "Collector Three",
            contact: {
              method: "trueEmail",
              email: "three@example.com",
              usedFallback: false,
              fallbackReason: null,
            },
            lanes: [
              {
                id: "dun",
                theyCanSend: [{ skuId: "SKU-1-DUN", owned: 2, extras: 1 }],
                youCanSend: [{ skuId: "SKU-2-DUN", owned: 2, extras: 1 }],
              },
            ],
          },
        ],
        totalOnPage: 2,
      }),
    );

    renderMatches();

    const testerTwoHeading = screen.getByRole("heading", { name: "Lost Tester 2" });
    const collectorThreeHeading = screen.getByRole("heading", { name: "Collector Three" });
    const testerTwoGroup = testerTwoHeading.closest("details");
    const collectorThreeGroup = collectorThreeHeading.closest("details");

    expect(testerTwoGroup).toHaveAttribute("open");
    expect(collectorThreeGroup).toHaveAttribute("open");
    expect(screen.getByText("Jezrien (DUN)")).toBeVisible();
    expect(screen.getByText("SKU-1-DUN (DUN)")).toBeVisible();

    await user.click(testerTwoHeading);

    expect(testerTwoGroup).not.toHaveAttribute("open");
    expect(collectorThreeGroup).toHaveAttribute("open");
    expect(screen.getByRole("heading", { name: "Lost Tester 2" })).toBeVisible();
    expect(screen.getByText("SKU-1-DUN (DUN)")).toBeVisible();

    await user.click(testerTwoHeading);

    expect(testerTwoGroup).toHaveAttribute("open");
    expect(collectorThreeGroup).toHaveAttribute("open");
    expect(screen.getByText("Jezrien (DUN)")).toBeVisible();
  });

  it("copies the resolved email from the person contact block", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    renderMatches();

    await user.click(screen.getByRole("button", { name: "Copy email" }));

    expect(writeText).toHaveBeenCalledWith("two@example.com");
  });

  it("omits the mailto link when the email is not a safe address", () => {
    mockUseTradeMatches.mockReturnValue(
      defaultMatchesHook({
        matches: [
          {
            userId: "user-2",
            displayName: "Lost Tester 2",
            contact: {
              method: "tradingEmail",
              email: "collector;cc=attacker@example.com",
              usedFallback: false,
              fallbackReason: null,
            },
            lanes: testerLanes(),
          },
        ],
      }),
    );

    renderMatches();

    expect(screen.getByRole("button", { name: "Copy email" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Email" })).not.toBeInTheDocument();
  });

  it("omits the mailto link when the email percent-encodes a separator", () => {
    mockUseTradeMatches.mockReturnValue(
      defaultMatchesHook({
        matches: [
          {
            userId: "user-2",
            displayName: "Lost Tester 2",
            contact: {
              method: "tradingEmail",
              email: "a%3Battacker@example.com",
              usedFallback: false,
              fallbackReason: null,
            },
            lanes: testerLanes(),
          },
        ],
      }),
    );

    renderMatches();

    expect(screen.getByRole("button", { name: "Copy email" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Email" })).not.toBeInTheDocument();
  });

  it("shows discord contact details instead of email buttons", () => {
    mockUseTradeMatches.mockReturnValue(
      defaultMatchesHook({
        matches: [
          {
            userId: "user-2",
            displayName: "Lost Tester 2",
            contact: {
              method: "discord",
              discordHandle: "kaladin",
              discordChannel: "Sanderson Collectors Guild",
              usedFallback: false,
              fallbackReason: null,
            },
            lanes: testerLanes(),
          },
        ],
      }),
    );

    renderMatches();

    expect(screen.getByText("Discord: kaladin in Sanderson Collectors Guild")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Copy email" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Email" })).not.toBeInTheDocument();
  });

  it("explains missing contact details without sharing the account email", () => {
    mockUseTradeMatches.mockReturnValue(
      defaultMatchesHook({
        matches: [
          {
            userId: "user-2",
            displayName: "Lost Tester 2",
            contact: {
              method: "tradingEmail",
              usedFallback: false,
              fallbackReason: "Trading email is not set, so no contact details were shared.",
            },
            lanes: testerLanes(),
          },
        ],
      }),
    );

    renderMatches();

    expect(screen.getByText("Contact Lost Tester 2")).toBeInTheDocument();
    expect(screen.getByText("Contact details are unavailable.")).toBeInTheDocument();
    expect(
      screen.getByText("Trading email is not set, so no contact details were shared."),
    ).toBeInTheDocument();
    expect(screen.queryByText(/two@example.com/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Copy email" })).not.toBeInTheDocument();
  });

  it("explains an empty match list without a fixed duplicate rule", () => {
    mockUseTradeMatches.mockReturnValue(
      defaultMatchesHook({
        matches: [],
        totalOnPage: 0,
      }),
    );

    renderMatches();

    expect(screen.getByRole("heading", { name: "No reciprocal matches yet" })).toBeInTheDocument();
    expect(
      screen.getByText(
        "Collect copies above what you keep, or mark ISO or UFT on an item's page, then check back as more collectors join.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByTestId("matches-empty-actions")).toBeInTheDocument();
    expect(screen.queryByText(/2\+/)).not.toBeInTheDocument();
    expect(screen.queryByText(/duplicates/i)).not.toBeInTheDocument();
  });

  it("shows opted-out message from backend response", () => {
    mockUseTradeMatches.mockReturnValue(
      defaultMatchesHook({
        callerOptedOut: true,
        matches: [],
      }),
    );

    renderMatches();
    expect(screen.getByText("Matching is disabled for your account")).toBeInTheDocument();
  });

  it("hides freshness controls on initial fetch while cooldown remains", () => {
    mockUseTradeMatches.mockReturnValue(
      defaultMatchesHook({
        cacheAgeSeconds: 2,
        refreshAvailableInSeconds: 28,
        showRefreshCountdown: false,
      }),
    );

    renderMatches();

    expect(screen.queryByText(/Can refresh in/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Refresh" })).not.toBeInTheDocument();
  });

  it("shows freshness countdown and disables refresh for cached arrivals", () => {
    const reload = vi.fn();
    mockUseTradeMatches.mockReturnValue(
      defaultMatchesHook({
        cacheAgeSeconds: 8,
        isUsingCachedResult: true,
        refreshAvailableInSeconds: 22,
        reload,
        showRefreshCountdown: true,
      }),
    );

    renderMatches();

    expect(screen.getByText("As of 8 seconds ago. Can refresh in 22 seconds.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Refresh" })).toBeDisabled();
  });

  it("shows you may now refresh briefly then keeps the button without text", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const reload = vi.fn();
    mockUseTradeMatches.mockReturnValue(
      defaultMatchesHook({
        cacheAgeSeconds: 30,
        isUsingCachedResult: true,
        refreshAvailableInSeconds: 0,
        reload,
        showRefreshCountdown: true,
      }),
    );

    renderMatches();

    expect(screen.getByText("You may now refresh.")).toBeInTheDocument();
    const refreshButton = screen.getByRole("button", { name: "Refresh" });
    expect(refreshButton).toBeEnabled();

    await act(async () => {
      vi.advanceTimersByTime(3_000);
    });

    expect(screen.queryByText("You may now refresh.")).not.toBeInTheDocument();
    expect(screen.queryByText(/As of/i)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Refresh" })).toBeEnabled();

    await user.click(refreshButton);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("shows refresh after cooldown ends even when countdown was hidden", async () => {
    mockUseTradeMatches.mockReturnValue(
      defaultMatchesHook({
        cacheAgeSeconds: 30,
        refreshAvailableInSeconds: 0,
        showRefreshCountdown: false,
      }),
    );

    renderMatches();

    expect(screen.getByText("You may now refresh.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Refresh" })).toBeEnabled();

    await act(async () => {
      vi.advanceTimersByTime(3_000);
    });

    expect(screen.queryByText("You may now refresh.")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Refresh" })).toBeEnabled();
  });

  it("passes the signed-in user id into the matches hook", () => {
    renderMatches();
    expect(mockUseTradeMatches).toHaveBeenCalledWith(
      "me",
      expect.objectContaining({ locationFilter: "off" }),
    );
  });

  it("renders search and lane filter controls", () => {
    renderMatches();

    expect(screen.getByLabelText("Search")).toBeInTheDocument();
    expect(screen.getByLabelText("Lane")).toHaveDisplayValue("All lanes");
    expect(screen.queryByLabelText("Category")).not.toBeInTheDocument();
    expect(screen.getByText(/Showing/i)).toBeInTheDocument();
  });

  it("renders pagination controls and navigates pages", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const goToNextPage = vi.fn();
    const goToPreviousPage = vi.fn();
    mockUseTradeMatches.mockReturnValue(
      defaultMatchesHook({
        canGoNext: true,
        canGoPrevious: false,
        goToNextPage,
        goToPreviousPage,
        hasMore: true,
        nextCursor: "user-2",
        pageIndex: 1,
        totalOnPage: 1,
      }),
    );

    renderMatches();

    expect(screen.getByRole("navigation", { name: "Matches pagination" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
    const nextButton = screen.getByRole("button", { name: "Next" });
    expect(nextButton).toBeEnabled();

    await user.click(nextButton);
    expect(goToNextPage).toHaveBeenCalledTimes(1);
  });

  it("shows welcome copy and pin-lane-off notice from query/prefs", () => {
    mockSubscribeUserPreferences.mockImplementation((_uid, onNext) => {
      onNext?.({ matchLanes: { dun: true, foil: true, pins: false } });
      return () => {};
    });
    mockUseTradeMatches.mockReturnValue(defaultMatchesHook({ matches: [] }));

    renderMatches("/matches?welcome=1");

    expect(screen.getByRole("heading", { name: /You're in/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Add spares/i })).toHaveAttribute(
      "href",
      "/getting-started?collect=pins",
    );
    expect(screen.getByRole("button", { name: /Share your list/i })).toBeInTheDocument();
    expect(screen.queryByText(/coming soon/i)).not.toBeInTheDocument();
    expect(screen.getByText(/Pin matching is off in Account/i)).toBeInTheDocument();
  });

  it("leaves location filters off by default", () => {
    renderMatches();

    expect(screen.getByRole("checkbox", { name: "Only my state" })).not.toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Only my country" })).not.toBeChecked();
    expect(
      screen.queryByText(/Only showing collectors who've set a location/i),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("shows a popup and keeps the box unchecked when location is not set", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderMatches();

    await user.click(screen.getByRole("checkbox", { name: "Only my country" }));

    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent(MATCH_LOCATION_FILTER_NOTICE);
    expect(screen.getByRole("link", { name: "Account page" })).toHaveAttribute("href", "/account");
    expect(screen.getByRole("checkbox", { name: "Only my country" })).not.toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Only my state" })).not.toBeChecked();

    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await user.click(screen.getByRole("checkbox", { name: "Only my state" }));
    expect(screen.getByRole("dialog")).toHaveTextContent(MATCH_LOCATION_FILTER_NOTICE);
    expect(screen.getByRole("checkbox", { name: "Only my state" })).not.toBeChecked();
  });

  it("requires a state before the state filter can be turned on", async () => {
    mockSubscribeUserPreferences.mockImplementation((_uid, onNext) => {
      onNext?.({
        matchLanes: { dun: true, foil: true, pins: true },
        matchCountry: "US",
        matchRegion: "",
      });
      return () => {};
    });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderMatches();

    await user.click(screen.getByRole("checkbox", { name: "Only my state" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Only my state" })).not.toBeChecked();

    await user.click(screen.getByRole("button", { name: "Close" }));
    await user.click(screen.getByRole("checkbox", { name: "Only my country" }));
    expect(screen.getByRole("checkbox", { name: "Only my country" })).toBeChecked();
    expect(screen.getByText("Only showing collectors who've set a location.")).toBeInTheDocument();
    expect(mockUseTradeMatches).toHaveBeenLastCalledWith(
      "me",
      expect.objectContaining({ locationFilter: "country", ready: true }),
    );
  });

  it("remembers a state filter and shows the explanatory line", async () => {
    mockSubscribeUserPreferences.mockImplementation((_uid, onNext) => {
      onNext?.({
        matchLanes: { dun: true, foil: true, pins: true },
        matchCountry: "US",
        matchRegion: "US-UT",
      });
      return () => {};
    });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const first = renderMatches();

    await user.click(screen.getByRole("checkbox", { name: "Only my state" }));
    expect(screen.getByRole("checkbox", { name: "Only my state" })).toBeChecked();
    expect(screen.getByText("Only showing collectors who've set a location.")).toBeInTheDocument();
    expect(mockUseTradeMatches).toHaveBeenLastCalledWith(
      "me",
      expect.objectContaining({ locationFilter: "state", ready: true }),
    );
    expect(screen.queryByText("United States")).not.toBeInTheDocument();
    expect(screen.queryByText("Utah")).not.toBeInTheDocument();

    first.unmount();
    renderMatches();

    expect(screen.getByRole("checkbox", { name: "Only my state" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Only my country" })).not.toBeChecked();
  });
});
