import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TRADE_LIST_SHARED } from "../../../analytics/events.js";
import { CopyToClipboardError } from "../../../lib/copyToClipboard.js";

const mockUseAuth = vi.fn();
const mockSubscribeUserPreferences = vi.fn();
const mockUseUserCollection = vi.fn();
const mockShareTradeListLink = vi.fn();
const mockCaptureEvent = vi.fn();
const mockEnableShare = vi.fn();
const mockRefreshShare = vi.fn();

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

const mockUseTradeShare = vi.fn();

vi.mock("../../../hooks/useTradeShare.js", () => ({
  useTradeShare: (...args) => mockUseTradeShare(...args),
}));

vi.mock("../../../lib/shareTradeListLink.js", () => ({
  shareTradeListLink: (...args) => mockShareTradeListLink(...args),
}));

vi.mock("../../Collection/utils/isoUftPost.js", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    buildShareUrl: vi.fn(() => "https://shardstash.web.app/t/share-empty?utm_source=share"),
  };
});

vi.mock("../../../analytics/posthog.js", () => ({
  captureEvent: (...args) => mockCaptureEvent(...args),
}));

import MatchesEmptyShare from "./MatchesEmptyShare.jsx";

describe("MatchesEmptyShare", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseAuth.mockReturnValue({
      user: { uid: "user-1", email: "ada@example.com", displayName: "Ada" },
    });
    mockUseUserCollection.mockReturnValue({
      entries: [{ skuId: "PIN-CF-01", quantity: 2 }],
      status: "ready",
      serverConfirmed: true,
    });
    mockSubscribeUserPreferences.mockImplementation((_uid, onNext) => {
      onNext?.({
        publicShareId: "",
        matchKeep: { dun: 1, foil: 1, pins: 1 },
        discordHandle: "",
        matchRegion: "",
      });
      return () => {};
    });
    mockEnableShare.mockResolvedValue("minted-share");
    mockRefreshShare.mockResolvedValue("existing-share");
    mockShareTradeListLink.mockResolvedValue("copy");
    mockUseTradeShare.mockReturnValue({
      busy: false,
      error: null,
      enableShare: mockEnableShare,
      refreshShare: mockRefreshShare,
      revokeShare: vi.fn(),
    });
  });

  it("does not publish or refresh a share until Share your list is clicked", async () => {
    const user = userEvent.setup();
    render(<MatchesEmptyShare />);

    expect(screen.getByRole("button", { name: /share your list/i })).toBeEnabled();
    expect(mockEnableShare).not.toHaveBeenCalled();
    expect(mockRefreshShare).not.toHaveBeenCalled();
    expect(mockShareTradeListLink).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: /share your list/i }));

    await waitFor(() => {
      expect(mockEnableShare).toHaveBeenCalledTimes(1);
      expect(mockShareTradeListLink).toHaveBeenCalledWith(
        "https://shardstash.web.app/t/share-empty?utm_source=share",
      );
    });
    expect(mockCaptureEvent).toHaveBeenCalledWith(TRADE_LIST_SHARED, {
      method: "copy",
      source: "matches_empty",
    });
  });

  it("keeps the share button disabled when signed out", () => {
    mockUseAuth.mockReturnValue({ user: null });

    render(<MatchesEmptyShare />);

    expect(screen.getByRole("button", { name: /loading/i })).toBeDisabled();
    expect(mockEnableShare).not.toHaveBeenCalled();
  });

  it("shows native share success copy", async () => {
    const user = userEvent.setup();
    mockShareTradeListLink.mockResolvedValue("native");

    render(<MatchesEmptyShare />);
    await user.click(screen.getByRole("button", { name: /share your list/i }));

    expect(await screen.findByText(/shared your trade list link/i)).toBeInTheDocument();
  });

  it("labels the button while share operations are busy", () => {
    mockUseTradeShare.mockReturnValue({
      busy: true,
      error: null,
      enableShare: mockEnableShare,
      refreshShare: mockRefreshShare,
      revokeShare: vi.fn(),
    });

    render(<MatchesEmptyShare />);

    expect(screen.getByRole("button", { name: /preparing link/i })).toBeDisabled();
  });

  it("disables share while collection is loading", () => {
    mockUseUserCollection.mockReturnValue({ entries: [], status: "loading" });

    render(<MatchesEmptyShare />);

    expect(screen.getByRole("button", { name: /loading/i })).toBeDisabled();
  });

  it("keeps the button in loading state until preferences arrive", () => {
    mockSubscribeUserPreferences.mockImplementation(() => () => {});

    render(<MatchesEmptyShare />);

    expect(screen.getByRole("button", { name: /loading/i })).toBeDisabled();
    expect(mockEnableShare).not.toHaveBeenCalled();
  });

  it("does not capture analytics when the native sheet is dismissed", async () => {
    const user = userEvent.setup();
    mockShareTradeListLink.mockRejectedValue(
      Object.assign(new Error("cancelled"), { name: "AbortError" }),
    );

    render(<MatchesEmptyShare />);
    await user.click(screen.getByRole("button", { name: /share your list/i }));

    await waitFor(() => {
      expect(mockShareTradeListLink).toHaveBeenCalled();
    });
    expect(mockCaptureEvent).not.toHaveBeenCalled();
  });

  it("surfaces manual copy fallback when clipboard sharing fails", async () => {
    const user = userEvent.setup();
    const url = "https://shardstash.web.app/t/share-empty?utm_source=share";
    mockShareTradeListLink.mockRejectedValue(new CopyToClipboardError(url));

    render(<MatchesEmptyShare />);
    await user.click(screen.getByRole("button", { name: /share your list/i }));

    expect(await screen.findByText(/copy this link manually/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: url })).toHaveAttribute("href", url);
    expect(mockCaptureEvent).not.toHaveBeenCalled();
  });

  it("reports a generic share failure after enableShare succeeds", async () => {
    const user = userEvent.setup();
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    mockShareTradeListLink.mockRejectedValue(new Error("share down"));

    render(<MatchesEmptyShare />);
    await user.click(screen.getByRole("button", { name: /share your list/i }));

    expect(await screen.findByText(/could not share your link/i)).toBeInTheDocument();
    consoleError.mockRestore();
  });

  it("shows prep error from the trade share hook", () => {
    mockUseTradeShare.mockReturnValue({
      busy: false,
      error: new Error("prep failed"),
      enableShare: mockEnableShare,
      refreshShare: mockRefreshShare,
      revokeShare: vi.fn(),
    });

    render(<MatchesEmptyShare />);

    expect(screen.getByText(/could not prepare your trade list link/i)).toBeInTheDocument();
  });

  it("surfaces enableShare failure without calling shareTradeListLink", async () => {
    const user = userEvent.setup();
    mockEnableShare.mockResolvedValue(null);

    render(<MatchesEmptyShare />);
    await user.click(screen.getByRole("button", { name: /share your list/i }));

    expect(await screen.findByText(/could not prepare your trade list link/i)).toBeInTheDocument();
    expect(mockShareTradeListLink).not.toHaveBeenCalled();
  });

  it("disables sharing when the collection failed to load", () => {
    mockUseUserCollection.mockReturnValue({ entries: [], status: "error" });

    render(<MatchesEmptyShare />);

    expect(screen.getByRole("button", { name: /share your list/i })).toBeDisabled();
    expect(screen.getByText(/could not load your collection/i)).toBeInTheDocument();
  });

  it("refreshes an existing share id on click without minting", async () => {
    const user = userEvent.setup();
    mockSubscribeUserPreferences.mockImplementation((_uid, onNext) => {
      onNext?.({
        publicShareId: "existing",
        matchKeep: { dun: 1, foil: 1, pins: 1 },
        discordHandle: "",
        matchRegion: "",
      });
      return () => {};
    });

    render(<MatchesEmptyShare />);
    await user.click(screen.getByRole("button", { name: /share your list/i }));

    await waitFor(() => {
      expect(mockRefreshShare).toHaveBeenCalledTimes(1);
      expect(mockEnableShare).not.toHaveBeenCalled();
    });
  });
});
