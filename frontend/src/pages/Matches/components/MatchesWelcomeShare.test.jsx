import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TRADE_LIST_SHARED } from "../../../analytics/events.js";

const mockUseAuth = vi.fn();
const mockSubscribeUserPreferences = vi.fn();
const mockUseUserCollection = vi.fn();
const mockUseTradeShare = vi.fn();
const mockShareTradeListLink = vi.fn();
const mockBuildShareUrl = vi.fn();
const mockCaptureEvent = vi.fn();

vi.mock("../../../contexts/AuthContext", () => ({
  useAuth: (...args) => mockUseAuth(...args),
}));

vi.mock("../../../lib/userPreferences.js", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    subscribeUserPreferences: (...args) => mockSubscribeUserPreferences(...args),
  };
});

vi.mock("../../Collection/hooks/useUserCollection.js", () => ({
  useUserCollection: (...args) => mockUseUserCollection(...args),
}));

vi.mock("../../../hooks/useTradeShare.js", () => ({
  useTradeShare: (...args) => mockUseTradeShare(...args),
}));

vi.mock("../../../lib/shareTradeListLink.js", () => ({
  shareTradeListLink: (...args) => mockShareTradeListLink(...args),
}));

vi.mock("../../Collection/utils/isoUftPost.js", () => ({
  buildShareUrl: (...args) => mockBuildShareUrl(...args),
}));

vi.mock("../../../analytics/posthog.js", () => ({
  captureEvent: (...args) => mockCaptureEvent(...args),
}));

import MatchesWelcomeShare from "./MatchesWelcomeShare.jsx";

describe("MatchesWelcomeShare", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseAuth.mockReturnValue({
      user: { uid: "user-1", email: "ada@example.com", displayName: "Ada" },
    });
    mockUseUserCollection.mockReturnValue({
      entries: [{ skuId: "PIN-CF-01", quantity: 2 }],
      status: "ready",
    });
    mockSubscribeUserPreferences.mockImplementation((_uid, onNext) => {
      onNext?.({
        publicShareId: "shareExisting",
        matchKeep: { dun: 1, foil: 1, pins: 1 },
        discordHandle: "",
        matchRegion: "",
      });
      return () => {};
    });
    mockUseTradeShare.mockReturnValue({
      busy: false,
      enableShare: vi.fn(),
      refreshShare: vi.fn().mockResolvedValue("shareExisting"),
      error: null,
    });
    mockBuildShareUrl.mockReturnValue(
      "https://shardstash.web.app/t/shareExisting?utm_source=share",
    );
    mockShareTradeListLink.mockResolvedValue("copy");
  });

  it("copies an existing public list link and captures trade_list_shared", async () => {
    const user = userEvent.setup();
    const refreshShare = vi.fn().mockResolvedValue("shareExisting");
    mockUseTradeShare.mockReturnValue({
      busy: false,
      enableShare: vi.fn(),
      refreshShare,
      error: null,
    });

    render(<MatchesWelcomeShare />);

    await user.click(screen.getByRole("button", { name: /share your list/i }));

    await waitFor(() => {
      expect(refreshShare).toHaveBeenCalledTimes(1);
    });
    expect(mockBuildShareUrl).toHaveBeenCalledWith({
      shareId: "shareExisting",
      campaign: "trade_list",
      medium: "trade_list",
    });
    expect(mockShareTradeListLink).toHaveBeenCalledWith(
      "https://shardstash.web.app/t/shareExisting?utm_source=share",
    );
    expect(mockCaptureEvent).toHaveBeenCalledWith(TRADE_LIST_SHARED, {
      method: "copy",
      source: "matches_welcome",
    });
    expect(await screen.findByText(/link copied to clipboard/i)).toBeInTheDocument();
  });

  it("enables public share when the user has no share id yet", async () => {
    const user = userEvent.setup();
    const enableShare = vi.fn().mockResolvedValue("newShareId");
    mockSubscribeUserPreferences.mockImplementation((_uid, onNext) => {
      onNext?.({
        publicShareId: "",
        matchKeep: { dun: 1, foil: 1, pins: 1 },
        discordHandle: "",
        matchRegion: "",
      });
      return () => {};
    });
    mockUseTradeShare.mockReturnValue({
      busy: false,
      enableShare,
      refreshShare: vi.fn(),
      error: null,
    });
    mockBuildShareUrl.mockReturnValue("https://shardstash.web.app/t/newShareId?utm_source=share");
    mockShareTradeListLink.mockResolvedValue("native");

    render(<MatchesWelcomeShare />);

    await user.click(screen.getByRole("button", { name: /share your list/i }));

    await waitFor(() => {
      expect(enableShare).toHaveBeenCalledTimes(1);
    });
    expect(mockCaptureEvent).toHaveBeenCalledWith(TRADE_LIST_SHARED, {
      method: "native",
      source: "matches_welcome",
    });
    expect(await screen.findByText(/shared your trade list link/i)).toBeInTheDocument();
  });

  it("disables the button while the collection is still loading", () => {
    mockUseUserCollection.mockReturnValue({ entries: [], status: "loading" });

    render(<MatchesWelcomeShare />);

    expect(screen.getByRole("button", { name: /share your list/i })).toBeDisabled();
  });

  it("disables the button when the collection failed to load", () => {
    mockUseUserCollection.mockReturnValue({ entries: [], status: "error" });

    render(<MatchesWelcomeShare />);

    expect(screen.getByRole("button", { name: /share your list/i })).toBeDisabled();
    expect(screen.getByText(/could not load your collection/i)).toBeInTheDocument();
  });
});
