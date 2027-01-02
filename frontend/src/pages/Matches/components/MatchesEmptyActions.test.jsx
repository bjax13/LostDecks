import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TRADE_FLAG_SET } from "../../../analytics/events.js";

const mockUseAuth = vi.fn();
const mockSubscribeUserPreferences = vi.fn();
const mockUseUserCollection = vi.fn();
const mockSetCollectionTradeFlag = vi.fn();
const mockCaptureEvent = vi.fn();
const mockBuildCandidates = vi.fn();
const mockGetSkuRecord = vi.fn();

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

const mockMutationStatus = vi.hoisted(() => ({ value: "idle" }));

vi.mock("../../Collectibles/hooks/useCollectionQuantityMutations.js", () => ({
  useCollectionQuantityMutations: () => ({
    setCollectionTradeFlag: mockSetCollectionTradeFlag,
    status: mockMutationStatus.value,
    error: null,
  }),
}));

vi.mock("../../Collection/utils/isoUftPost.js", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    buildMatchesEmptyActionCandidates: (...args) => mockBuildCandidates(...args),
  };
});

vi.mock("../../../data/collectibles", () => ({
  getSkuRecord: (...args) => mockGetSkuRecord(...args),
}));

vi.mock("../../../analytics/posthog.js", () => ({
  captureEvent: (...args) => mockCaptureEvent(...args),
}));

vi.mock("./MatchesEmptyShare.jsx", () => ({
  default: () => <button type="button">Share your list</button>,
}));

import { TestMemoryRouter } from "../../../test/router.jsx";
import MatchesEmptyActions from "./MatchesEmptyActions.jsx";

function renderActions() {
  return render(
    <TestMemoryRouter>
      <MatchesEmptyActions />
    </TestMemoryRouter>,
  );
}

describe("MatchesEmptyActions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseAuth.mockReturnValue({
      user: { uid: "user-1", displayName: "Ada" },
    });
    mockUseUserCollection.mockReturnValue({
      entries: [{ skuId: "LT24-ELS-01-DUN", quantity: 2 }],
      status: "ready",
    });
    mockSubscribeUserPreferences.mockImplementation((_uid, onNext) => {
      onNext?.({ matchKeep: { dun: 1, foil: 1, pins: 1 } });
      return () => {};
    });
    mockBuildCandidates.mockReturnValue({
      uftCandidates: [{ skuId: "LT24-ELS-01-DUN", owned: 2, extras: 1 }],
      isoCandidates: [{ skuId: "LT24-ELS-02-DUN" }],
    });
    mockGetSkuRecord.mockImplementation((skuId) => ({
      skuId,
      cardId: skuId,
      finish: "DUN",
      card: { id: skuId, displayName: `Card ${skuId}`, category: "story" },
    }));
    mockSetCollectionTradeFlag.mockResolvedValue({ tradeFlag: "iso" });
    mockMutationStatus.value = "idle";
  });

  it("lists spare and gap rows with ISO / UFT toggles and share control", () => {
    renderActions();

    expect(screen.getByRole("heading", { name: "Spares to mark UFT" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Gaps to mark ISO" })).toBeInTheDocument();
    expect(screen.getByText(/Card LT24-ELS-01-DUN/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Share your list" })).toBeInTheDocument();
  });

  it("renders pin imagery and falls back to the sku id label", () => {
    mockBuildCandidates.mockReturnValue({
      uftCandidates: [{ skuId: "PIN-CF-01", owned: 2, extras: 1 }],
      isoCandidates: [],
    });
    mockGetSkuRecord.mockImplementation((skuId) => {
      if (skuId === "PIN-CF-01") {
        return {
          skuId,
          cardId: skuId,
          card: {
            id: "PIN-CF-01",
            displayName: "Shredhead",
            category: "pin",
            collectibleType: "pin",
          },
        };
      }
      return { skuId, cardId: skuId, card: null };
    });

    renderActions();

    expect(screen.getByText("Shredhead")).toBeInTheDocument();
  });

  it("falls back to the raw sku id when catalog metadata is missing", () => {
    mockBuildCandidates.mockReturnValue({
      uftCandidates: [],
      isoCandidates: [{ skuId: "UNKNOWN-SKU-01" }],
    });
    mockGetSkuRecord.mockReturnValue(null);

    renderActions();

    expect(screen.getByText("UNKNOWN-SKU-01")).toBeInTheDocument();
  });

  it("formats a single spare and plural spares in qty copy", () => {
    mockBuildCandidates.mockReturnValue({
      uftCandidates: [
        { skuId: "LT24-ELS-01-DUN", owned: 2, extras: 1 },
        { skuId: "LT24-ELS-03-DUN", owned: 4, extras: 3 },
      ],
      isoCandidates: [],
    });
    mockGetSkuRecord.mockImplementation((skuId) => ({
      skuId,
      cardId: skuId,
      finish: "DUN",
      card: { id: skuId, displayName: `Card ${skuId}`, category: "story" },
    }));

    renderActions();

    expect(screen.getByText("1 spare")).toBeInTheDocument();
    expect(screen.getByText("3 spares · own 4")).toBeInTheDocument();
  });

  it("renders only spare rows when there are no ISO gaps", () => {
    mockBuildCandidates.mockReturnValue({
      uftCandidates: [{ skuId: "LT24-ELS-01-DUN", owned: 2, extras: 1 }],
      isoCandidates: [],
    });

    renderActions();

    expect(screen.getByRole("heading", { name: "Spares to mark UFT" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Gaps to mark ISO" })).not.toBeInTheDocument();
  });

  it("renders only ISO gaps when there are no spare rows", () => {
    mockBuildCandidates.mockReturnValue({
      uftCandidates: [],
      isoCandidates: [{ skuId: "LT24-ELS-02-DUN" }],
    });

    renderActions();

    expect(screen.queryByRole("heading", { name: "Spares to mark UFT" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Gaps to mark ISO" })).toBeInTheDocument();
  });

  it("does not emit analytics when save fails", async () => {
    const user = userEvent.setup();
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    mockSetCollectionTradeFlag.mockRejectedValue(new Error("save failed"));

    renderActions();
    await user.click(screen.getAllByRole("button", { name: "ISO" })[0]);

    await waitFor(() => {
      expect(mockSetCollectionTradeFlag).toHaveBeenCalled();
    });
    expect(mockCaptureEvent).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it("ignores toggles when sku metadata is missing", async () => {
    const user = userEvent.setup();
    mockGetSkuRecord.mockReturnValue(null);

    renderActions();
    await user.click(screen.getAllByRole("button", { name: "ISO" })[0]);

    expect(mockSetCollectionTradeFlag).not.toHaveBeenCalled();
  });

  it("prompts before ISO when an explicit for-trade count is set", async () => {
    const user = userEvent.setup();
    mockUseUserCollection.mockReturnValue({
      entries: [{ id: "doc-iso", skuId: "LT24-ELS-02-DUN", quantity: 2, tradeQuantity: 1 }],
      status: "ready",
    });

    renderActions();
    const gapSection = screen.getByRole("heading", { name: "Gaps to mark ISO" }).closest("section");
    await user.click(within(gapSection).getByRole("button", { name: "ISO" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(mockSetCollectionTradeFlag).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: /mark iso and save/i }));
    await waitFor(() => {
      expect(mockSetCollectionTradeFlag).toHaveBeenCalled();
    });
  });

  it("captures trade_flag_set when a flag is saved", async () => {
    const user = userEvent.setup();
    renderActions();

    const isoButtons = screen.getAllByRole("button", { name: "ISO" });
    await user.click(isoButtons[0]);

    await waitFor(() => {
      expect(mockSetCollectionTradeFlag).toHaveBeenCalledWith(
        expect.objectContaining({
          tradeFlag: "iso",
        }),
      );
    });
    expect(mockCaptureEvent).toHaveBeenCalledWith(TRADE_FLAG_SET, {
      flag: "iso",
      skuId: "LT24-ELS-01-DUN",
    });
  });

  it("shows a loading line before preferences and collection are ready", () => {
    mockUseUserCollection.mockReturnValue({ entries: [], status: "loading" });
    mockSubscribeUserPreferences.mockImplementation(() => () => {});

    renderActions();

    expect(screen.getByText(/Loading your collection/i)).toBeInTheDocument();
  });

  it("shows an error when the collection query fails", () => {
    mockUseUserCollection.mockReturnValue({ entries: [], status: "error" });

    renderActions();

    expect(screen.getByText(/Could not load your collection/i)).toBeInTheDocument();
  });

  it("shows collection guidance when there are no candidates", () => {
    mockBuildCandidates.mockReturnValue({ uftCandidates: [], isoCandidates: [] });

    renderActions();

    expect(screen.getByText(/Add cards or pins/i)).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Spares to mark UFT" })).not.toBeInTheDocument();
  });

  it("toggles UFT on a spare row", async () => {
    const user = userEvent.setup();
    renderActions();

    const uftButtons = screen.getAllByRole("button", { name: "UFT" });
    await user.click(uftButtons[0]);

    await waitFor(() => {
      expect(mockSetCollectionTradeFlag).toHaveBeenCalledWith(
        expect.objectContaining({ tradeFlag: "uft" }),
      );
    });
    expect(mockCaptureEvent).toHaveBeenCalledWith(TRADE_FLAG_SET, {
      flag: "uft",
      skuId: "LT24-ELS-01-DUN",
    });
  });

  it("clears an active flag without emitting trade_flag_set", async () => {
    const user = userEvent.setup();
    mockUseUserCollection.mockReturnValue({
      entries: [{ skuId: "LT24-ELS-01-DUN", quantity: 2, tradeFlag: "iso" }],
      status: "ready",
    });

    renderActions();
    await user.click(screen.getAllByRole("button", { name: "ISO" })[0]);

    await waitFor(() => {
      expect(mockSetCollectionTradeFlag).toHaveBeenCalledWith(
        expect.objectContaining({ tradeFlag: null }),
      );
    });
    expect(mockCaptureEvent).not.toHaveBeenCalled();
  });
});
