import { act, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearPendingPicks, savePendingPicks } from "../lib/pendingPicks.js";
import { PENDING_PICKS_APPLY_MAX_ATTEMPTS, PendingPicksApplier } from "./useApplyPendingPicks.js";

const mockNavigate = vi.hoisted(() => vi.fn());
const mockApplyBulk = vi.hoisted(() => vi.fn());
const mockUseAuth = vi.hoisted(() => vi.fn());
const mockUseUserCollection = vi.hoisted(() => vi.fn());
const mockCaptureQrPicksSaved = vi.hoisted(() => vi.fn());
const mockCaptureEvent = vi.hoisted(() => vi.fn());

vi.mock("react-router-dom", () => ({
  useNavigate: () => mockNavigate,
}));

vi.mock("../contexts/AuthContext", () => ({
  useAuth: () => mockUseAuth(),
}));

vi.mock("../pages/Collection/hooks/useUserCollection", () => ({
  useUserCollection: (...args) => mockUseUserCollection(...args),
}));

vi.mock("../pages/Collection/utils/bulkImport", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    applyBulkCollectionUpdate: (...args) => mockApplyBulk(...args),
  };
});

vi.mock("../analytics/qrPicksAnalytics.js", () => ({
  captureQrPicksSaved: (...args) => mockCaptureQrPicksSaved(...args),
}));

vi.mock("../analytics/posthog.js", () => ({
  captureEvent: (...args) => mockCaptureEvent(...args),
}));

describe("PendingPicksApplier", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  beforeEach(() => {
    vi.clearAllMocks();
    clearPendingPicks();
    mockUseAuth.mockReturnValue({ user: { uid: "u1" } });
    mockUseUserCollection.mockReturnValue({
      entries: [{ skuId: "PIN-CF-01", quantity: 1 }],
      status: "ready",
      serverConfirmed: true,
    });
    mockApplyBulk.mockResolvedValue({ created: 0, updated: 1, deleted: 0 });
  });

  it("applies pending picks once and navigates to matches welcome", async () => {
    savePendingPicks({ "PIN-CF-01": 2, "PIN-CF-02": 1 }, { flow: "quick_pins" });
    render(<PendingPicksApplier />);

    await waitFor(() => {
      expect(mockApplyBulk).toHaveBeenCalledTimes(1);
    });
    expect(mockApplyBulk).toHaveBeenCalledWith({
      ownerUid: "u1",
      rows: [
        { skuId: "PIN-CF-01", quantity: 2 },
        { skuId: "PIN-CF-02", quantity: 1 },
      ],
      existingEntries: [{ skuId: "PIN-CF-01", quantity: 1 }],
      allowPins: true,
    });
    expect(mockNavigate).toHaveBeenCalledWith("/matches?welcome=1", { replace: true });
    expect(window.localStorage.getItem("pendingPinPicks")).toBeNull();
    expect(mockCaptureQrPicksSaved).toHaveBeenCalledWith(
      expect.objectContaining({
        user: { uid: "u1" },
        rowsWritten: 2,
        source: expect.any(Object),
      }),
    );
    expect(mockCaptureEvent).toHaveBeenCalledWith(
      "getting_started_saved",
      expect.objectContaining({
        collectibleType: "pins",
        flow: "quick_pins",
        updated: 1,
      }),
    );
  });

  it("does nothing when there are no pending picks", async () => {
    render(<PendingPicksApplier />);
    await waitFor(() => {
      expect(mockApplyBulk).not.toHaveBeenCalled();
    });
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it("does not apply until the server confirms the collection snapshot", async () => {
    savePendingPicks({ "PIN-CF-02": 1 });
    mockUseUserCollection.mockReturnValue({
      entries: [],
      status: "ready",
      serverConfirmed: false,
    });

    const { rerender } = render(<PendingPicksApplier />);
    await waitFor(() => {
      expect(mockApplyBulk).not.toHaveBeenCalled();
    });

    mockUseUserCollection.mockReturnValue({
      entries: [{ id: "PIN-CF-01", quantity: 1 }],
      status: "ready",
      serverConfirmed: true,
    });
    rerender(<PendingPicksApplier />);

    await waitFor(() => {
      expect(mockApplyBulk).toHaveBeenCalledTimes(1);
    });
  });

  it.each([
    { label: "idle", status: "idle", entries: [] },
    { label: "loading", status: "loading", entries: [] },
    { label: "error", status: "error", entries: [{ skuId: "PIN-CF-01", quantity: 1 }] },
  ])("does not apply picks while collection status is $label", async ({ status, entries }) => {
    savePendingPicks({ "PIN-CF-01": 2 });
    mockUseUserCollection.mockReturnValue({ entries, status });

    const { rerender } = render(<PendingPicksApplier />);

    await waitFor(() => {
      expect(mockApplyBulk).not.toHaveBeenCalled();
    });
    expect(mockNavigate).not.toHaveBeenCalled();

    mockUseUserCollection.mockReturnValue({
      entries: [{ skuId: "PIN-CF-01", quantity: 1 }],
      status: "ready",
      serverConfirmed: true,
    });
    rerender(<PendingPicksApplier />);

    await waitFor(() => {
      expect(mockApplyBulk).toHaveBeenCalledTimes(1);
    });
    expect(mockNavigate).toHaveBeenCalledWith("/matches?welcome=1", { replace: true });
  });

  it("retries apply after a failure once the collection is ready", async () => {
    vi.useFakeTimers();
    savePendingPicks({ "PIN-CF-01": 2 });
    mockApplyBulk.mockRejectedValueOnce(new Error("network"));
    mockApplyBulk.mockResolvedValue({ created: 0, updated: 1, deleted: 0 });

    render(<PendingPicksApplier />);

    await act(async () => {
      await vi.runAllTimersAsync();
    });

    expect(mockApplyBulk).toHaveBeenCalledTimes(2);
    expect(mockNavigate).toHaveBeenCalledWith("/matches?welcome=1", { replace: true });
  });

  it("does not call bulk import when owned Shredhead is the only Have pick", async () => {
    savePendingPicks({ "PIN-CF-01": 1 });
    mockUseUserCollection.mockReturnValue({
      status: "ready",
      serverConfirmed: true,
      entries: [{ id: "PIN-CF-01", ownerUid: "u1", quantity: 1 }],
    });

    render(<PendingPicksApplier />);

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith("/matches?welcome=1", { replace: true });
    });
    expect(mockApplyBulk).not.toHaveBeenCalled();
    expect(window.localStorage.getItem("pendingPinPicks")).toBeNull();
  });

  it("writes Howlerina once and still clears when entries change mid-apply", async () => {
    savePendingPicks({ "PIN-CF-02": 1 });
    mockUseUserCollection.mockReturnValue({
      entries: [{ id: "PIN-CF-01", quantity: 1 }],
      status: "ready",
      serverConfirmed: true,
    });

    let resolveApply;
    const applyDeferred = new Promise((resolve) => {
      resolveApply = () => resolve({ created: 1, updated: 0, deleted: 0 });
    });
    mockApplyBulk.mockReturnValue(applyDeferred);

    const { rerender } = render(<PendingPicksApplier />);

    await waitFor(() => {
      expect(mockApplyBulk).toHaveBeenCalledTimes(1);
    });
    expect(mockApplyBulk).toHaveBeenCalledWith(
      expect.objectContaining({
        existingEntries: [{ id: "PIN-CF-01", quantity: 1 }],
        rows: [{ skuId: "PIN-CF-02", quantity: 1 }],
      }),
    );

    mockUseUserCollection.mockReturnValue({
      entries: [
        { id: "PIN-CF-01", quantity: 1 },
        { id: "auto-id-1", skuId: "PIN-CF-02", quantity: 1 },
      ],
      status: "ready",
      serverConfirmed: true,
    });
    rerender(<PendingPicksApplier />);

    await act(async () => {
      resolveApply();
    });

    await waitFor(() => {
      expect(mockApplyBulk).toHaveBeenCalledTimes(1);
      expect(mockNavigate).toHaveBeenCalledWith("/matches?welcome=1", { replace: true });
    });
    expect(window.localStorage.getItem("pendingPinPicks")).toBeNull();
  });

  it("does not bulk-write Shredhead when the server snapshot already shows it owned", async () => {
    savePendingPicks({ "PIN-CF-01": 1, "PIN-CF-02": 1 });
    mockUseUserCollection.mockReturnValue({
      status: "ready",
      serverConfirmed: true,
      entries: [{ id: "PIN-CF-01", ownerUid: "u1", quantity: 1 }],
    });

    render(<PendingPicksApplier />);

    await waitFor(() => {
      expect(mockApplyBulk).toHaveBeenCalledTimes(1);
    });
    expect(mockApplyBulk).toHaveBeenCalledWith({
      ownerUid: "u1",
      rows: [{ skuId: "PIN-CF-02", quantity: 1 }],
      existingEntries: [{ id: "PIN-CF-01", ownerUid: "u1", quantity: 1 }],
      allowPins: true,
    });
  });

  it("lands manual getting started saves on collections onboarding", async () => {
    savePendingPicks({ "PIN-CF-01": 2, "PIN-CF-02": 1 }, { flow: "manual_review" });
    render(<PendingPicksApplier />);

    await waitFor(() => {
      expect(mockApplyBulk).toHaveBeenCalledTimes(1);
    });
    expect(mockNavigate).toHaveBeenCalledWith("/collections", {
      replace: true,
      state: { onboardingComplete: true },
    });
    expect(mockCaptureQrPicksSaved).not.toHaveBeenCalled();
    expect(mockCaptureEvent).toHaveBeenCalledWith("getting_started_saved", {
      collectibleType: "pins",
      flow: "manual_review",
      created: 0,
      updated: 1,
      deleted: 0,
    });
  });

  it("fires getting_started_saved with cards collectibleType for manual review picks", async () => {
    savePendingPicks({ "LT24-ELS-01-DUN": 1 }, { flow: "manual_review" });
    mockUseUserCollection.mockReturnValue({
      entries: [],
      status: "ready",
      serverConfirmed: true,
    });
    mockApplyBulk.mockResolvedValue({ created: 1, updated: 0, deleted: 0 });
    render(<PendingPicksApplier />);

    await waitFor(() => {
      expect(mockApplyBulk).toHaveBeenCalledTimes(1);
    });
    expect(mockCaptureQrPicksSaved).not.toHaveBeenCalled();
    expect(mockCaptureEvent).toHaveBeenCalledWith("getting_started_saved", {
      collectibleType: "cards",
      flow: "manual_review",
      created: 1,
      updated: 0,
      deleted: 0,
    });
  });

  it("fires getting_started_saved with both collectibleType for mixed manual review picks", async () => {
    savePendingPicks({ "PIN-CF-01": 1, "LT24-ELS-01-DUN": 1 }, { flow: "manual_review" });
    mockUseUserCollection.mockReturnValue({
      entries: [],
      status: "ready",
      serverConfirmed: true,
    });
    mockApplyBulk.mockResolvedValue({ created: 2, updated: 0, deleted: 0 });
    render(<PendingPicksApplier />);

    await waitFor(() => {
      expect(mockApplyBulk).toHaveBeenCalledTimes(1);
    });
    expect(mockCaptureQrPicksSaved).not.toHaveBeenCalled();
    expect(mockCaptureEvent).toHaveBeenCalledWith("getting_started_saved", {
      collectibleType: "both",
      flow: "manual_review",
      created: 2,
      updated: 0,
      deleted: 0,
    });
  });

  it("returns to collectibles after signed-out add picks apply", async () => {
    savePendingPicks(
      { "LT24-ELS-01-DUN": 1 },
      { flow: "collectibles_add", returnTo: "/collectibles?category=pin" },
    );
    mockUseUserCollection.mockReturnValue({
      entries: [],
      status: "ready",
      serverConfirmed: true,
    });
    render(<PendingPicksApplier />);

    await waitFor(() => {
      expect(mockApplyBulk).toHaveBeenCalledTimes(1);
    });
    expect(mockNavigate).toHaveBeenCalledWith("/collectibles?category=pin", { replace: true });
    expect(mockCaptureQrPicksSaved).not.toHaveBeenCalled();
    expect(mockCaptureEvent).not.toHaveBeenCalled();
  });

  it("stops after max attempts, keeps pending picks, and surfaces an alert", async () => {
    vi.useFakeTimers();
    savePendingPicks({ "PIN-CF-01": 2 });
    mockApplyBulk.mockRejectedValue(new Error("permission-denied"));

    render(<PendingPicksApplier />);

    await act(async () => {
      await vi.runAllTimersAsync();
    });
    await act(async () => {
      await Promise.resolve();
    });

    expect(mockApplyBulk).toHaveBeenCalledTimes(PENDING_PICKS_APPLY_MAX_ATTEMPTS);
    expect(mockNavigate).not.toHaveBeenCalled();
    expect(mockCaptureQrPicksSaved).not.toHaveBeenCalled();
    expect(window.localStorage.getItem("pendingPinPicks")).not.toBeNull();
    expect(screen.getByRole("alert")).toHaveTextContent(/couldn't save your pending picks/i);
  });
});
