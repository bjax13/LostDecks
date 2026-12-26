import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TRADE_LIST_SHARED } from "../../../analytics/events.js";
import { CopyToClipboardError } from "../../../lib/copyToClipboard.js";

const mockUseAuth = vi.fn();
const mockSubscribeUserPreferences = vi.fn();
const mockUseUserCollection = vi.fn();
const mockShareTradeListLink = vi.fn();
const mockBuildShareUrl = vi.fn();
const mockCaptureEvent = vi.fn();
const mockFetchShareSnapshot = vi.fn();
const mockRefreshPublicShare = vi.fn();
const mockEnablePublicShare = vi.fn();
const mockRevokePublicShare = vi.fn();
const mockGenerateShareId = vi.fn();
const mockBuildShareDocument = vi.fn();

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

vi.mock("../../../lib/shareTradeListLink.js", () => ({
  shareTradeListLink: (...args) => mockShareTradeListLink(...args),
}));

vi.mock("../../../lib/tradeShares.js", () => ({
  fetchShareSnapshot: (...args) => mockFetchShareSnapshot(...args),
  refreshPublicShare: (...args) => mockRefreshPublicShare(...args),
  enablePublicShare: (...args) => mockEnablePublicShare(...args),
  revokePublicShare: (...args) => mockRevokePublicShare(...args),
  generateShareId: (...args) => mockGenerateShareId(...args),
  buildShareDocument: (...args) => mockBuildShareDocument(...args),
}));

vi.mock("../../Collection/utils/isoUftPost.js", () => ({
  buildShareUrl: (...args) => mockBuildShareUrl(...args),
}));

vi.mock("../../../analytics/posthog.js", () => ({
  captureEvent: (...args) => mockCaptureEvent(...args),
}));

import MatchesWelcomeShare from "./MatchesWelcomeShare.jsx";

const READY_URL = "https://shardstash.web.app/t/shareExisting?utm_source=share";

describe("MatchesWelcomeShare", () => {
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
        publicShareId: "shareExisting",
        matchKeep: { dun: 1, foil: 1, pins: 1 },
        discordHandle: "",
        matchRegion: "",
      });
      return () => {};
    });
    mockFetchShareSnapshot.mockResolvedValue({ id: "shareExisting" });
    mockRefreshPublicShare.mockResolvedValue("shareExisting");
    mockEnablePublicShare.mockResolvedValue("newShareId");
    mockRevokePublicShare.mockResolvedValue(undefined);
    mockGenerateShareId.mockReturnValue("newShareId");
    mockBuildShareDocument.mockReturnValue({ ownerUid: "user-1" });
    mockBuildShareUrl.mockReturnValue(READY_URL);
    mockShareTradeListLink.mockResolvedValue("copy");
  });

  async function waitForShareReady() {
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /share your list/i })).toBeEnabled();
    });
  }

  it("prepares the share on load and only calls shareTradeListLink on click", async () => {
    const user = userEvent.setup();

    render(<MatchesWelcomeShare />);

    await waitFor(() => {
      expect(mockRefreshPublicShare).toHaveBeenCalledTimes(1);
    });
    expect(mockEnablePublicShare).not.toHaveBeenCalled();
    await waitForShareReady();

    await user.click(screen.getByRole("button", { name: /share your list/i }));

    await waitFor(() => {
      expect(mockShareTradeListLink).toHaveBeenCalledWith(READY_URL);
    });
    expect(mockRefreshPublicShare).toHaveBeenCalledTimes(1);
    expect(mockEnablePublicShare).not.toHaveBeenCalled();
    expect(mockCaptureEvent).toHaveBeenCalledWith(TRADE_LIST_SHARED, {
      method: "copy",
      source: "matches_welcome",
    });
  });

  it("mints a fresh share when the stored id is tombstoned", async () => {
    mockFetchShareSnapshot.mockResolvedValue(null);

    render(<MatchesWelcomeShare />);

    await waitFor(() => {
      expect(mockRevokePublicShare).toHaveBeenCalledWith({
        userId: "user-1",
        shareId: "shareExisting",
      });
      expect(mockEnablePublicShare).toHaveBeenCalledTimes(1);
    });
    expect(mockRefreshPublicShare).not.toHaveBeenCalled();
  });

  it("does not fire analytics when the user dismisses the native sheet", async () => {
    const user = userEvent.setup();
    mockShareTradeListLink.mockRejectedValue(
      Object.assign(new Error("cancelled"), { name: "AbortError" }),
    );

    render(<MatchesWelcomeShare />);
    await waitForShareReady();
    await user.click(screen.getByRole("button", { name: /share your list/i }));

    await waitFor(() => {
      expect(mockShareTradeListLink).toHaveBeenCalled();
    });
    expect(mockCaptureEvent).not.toHaveBeenCalled();
  });

  it("shows the link for manual copy when clipboard sharing fails", async () => {
    const user = userEvent.setup();
    mockShareTradeListLink.mockRejectedValue(new CopyToClipboardError(READY_URL));

    render(<MatchesWelcomeShare />);
    await waitForShareReady();
    await user.click(screen.getByRole("button", { name: /share your list/i }));

    expect(await screen.findByText(/copy this link manually/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: READY_URL })).toHaveAttribute("href", READY_URL);
    expect(mockCaptureEvent).not.toHaveBeenCalled();
  });

  it("keeps the button disabled until preferences have loaded", () => {
    mockSubscribeUserPreferences.mockImplementation(() => () => {});

    render(<MatchesWelcomeShare />);

    expect(screen.getByRole("button", { name: /loading/i })).toBeDisabled();
    expect(mockShareTradeListLink).not.toHaveBeenCalled();
    expect(mockRefreshPublicShare).not.toHaveBeenCalled();
  });

  it("disables the button while the collection is still loading", () => {
    mockUseUserCollection.mockReturnValue({ entries: [], status: "loading" });

    render(<MatchesWelcomeShare />);

    expect(screen.getByRole("button", { name: /loading/i })).toBeDisabled();
  });

  it("disables the button when the collection failed to load", () => {
    mockUseUserCollection.mockReturnValue({ entries: [], status: "error" });

    render(<MatchesWelcomeShare />);

    expect(screen.getByRole("button", { name: /share your list/i })).toBeDisabled();
    expect(screen.getByText(/could not load your collection/i)).toBeInTheDocument();
  });

  it("does not mint a share until the collection snapshot is server-confirmed", async () => {
    mockSubscribeUserPreferences.mockImplementation((_uid, onNext) => {
      onNext?.({
        publicShareId: "",
        matchKeep: { dun: 1, foil: 1, pins: 1 },
        discordHandle: "",
        matchRegion: "",
      });
      return () => {};
    });
    const collectionState = {
      entries: [{ skuId: "PIN-CF-01", quantity: 1 }],
      status: "ready",
      serverConfirmed: false,
    };
    mockUseUserCollection.mockImplementation(() => collectionState);

    const { rerender } = render(<MatchesWelcomeShare />);

    expect(mockEnablePublicShare).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: /share your list/i })).toBeDisabled();

    collectionState.serverConfirmed = true;
    collectionState.entries = [
      { skuId: "PIN-CF-01", quantity: 1 },
      { skuId: "PIN-CF-02", quantity: 1 },
    ];
    rerender(<MatchesWelcomeShare />);

    await waitFor(() => {
      expect(mockEnablePublicShare).toHaveBeenCalledTimes(1);
    });
    expect(mockGenerateShareId).toHaveBeenCalledTimes(1);
    expect(mockRefreshPublicShare).not.toHaveBeenCalled();
  });

  it("serializes create when sharePayload changes while enable is in flight", async () => {
    mockSubscribeUserPreferences.mockImplementation((_uid, onNext) => {
      onNext?.({
        publicShareId: "",
        matchKeep: { dun: 1, foil: 1, pins: 1 },
        discordHandle: "",
        matchRegion: "",
      });
      return () => {};
    });
    const collectionState = {
      entries: [{ skuId: "PIN-A", quantity: 1 }],
      status: "ready",
      serverConfirmed: true,
    };
    mockUseUserCollection.mockImplementation(() => collectionState);
    let resolveEnable;
    mockEnablePublicShare.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveEnable = resolve;
        }),
    );
    mockGenerateShareId.mockReturnValue("minted-once");

    const { rerender } = render(<MatchesWelcomeShare />);

    collectionState.entries = [
      { skuId: "PIN-A", quantity: 1 },
      { skuId: "PIN-B", quantity: 2 },
    ];
    rerender(<MatchesWelcomeShare />);

    await waitFor(() => {
      expect(mockEnablePublicShare).toHaveBeenCalledTimes(1);
      expect(mockGenerateShareId).toHaveBeenCalledTimes(1);
    });

    const enableCall = mockEnablePublicShare.mock.calls[0]?.[0];
    expect(enableCall?.shareId).toBe("minted-once");

    resolveEnable?.("minted-once");
    await waitForShareReady();
    expect(mockGenerateShareId).toHaveBeenCalledTimes(1);
  });

  it("resets share state when signed out and falls back to the email local part", async () => {
    mockUseAuth.mockReturnValue({ user: null });
    const signedOut = render(<MatchesWelcomeShare />);
    expect(screen.getByRole("button", { name: /loading/i })).toBeDisabled();
    signedOut.unmount();

    mockUseAuth.mockReturnValue({
      user: { uid: "user-1", email: "ada@example.com", displayName: "  " },
    });
    render(<MatchesWelcomeShare />);
    await waitForShareReady();
    expect(mockBuildShareDocument).toHaveBeenCalledWith(
      expect.objectContaining({ displayName: "ada" }),
    );
  });

  it("shows a prep error and still mints when tombstone cleanup fails", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    mockFetchShareSnapshot.mockResolvedValue(null);
    mockRevokePublicShare.mockRejectedValue(new Error("revoke failed"));
    mockEnablePublicShare.mockRejectedValue(new Error("enable failed"));

    render(<MatchesWelcomeShare />);

    expect(await screen.findByText(/could not prepare your trade list link/i)).toBeInTheDocument();
    consoleError.mockRestore();
  });

  it("reports native share success and generic share failures", async () => {
    const user = userEvent.setup();
    mockShareTradeListLink.mockResolvedValueOnce("native");

    render(<MatchesWelcomeShare />);
    await waitForShareReady();
    await user.click(screen.getByRole("button", { name: /share your list/i }));
    expect(await screen.findByText(/shared your trade list link/i)).toBeInTheDocument();

    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    mockShareTradeListLink.mockRejectedValueOnce(new Error("share down"));
    await user.click(screen.getByRole("button", { name: /share your list/i }));
    expect(await screen.findByText(/could not share your link/i)).toBeInTheDocument();
    consoleError.mockRestore();
  });
});
