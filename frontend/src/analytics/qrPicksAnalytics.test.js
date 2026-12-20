import { beforeEach, describe, expect, it, vi } from "vitest";

const posthogMocks = vi.hoisted(() => ({
  syncPostHogUser: vi.fn(),
  captureEvent: vi.fn(),
  consumeRecentSignup: vi.fn(() => true),
}));

vi.mock("./posthog.js", () => posthogMocks);

import { QR_PICKS_SAVED } from "./events.js";
import { captureQrPicksSaved, countActivePicks } from "./qrPicksAnalytics.js";

describe("qrPicksAnalytics", () => {
  beforeEach(() => {
    posthogMocks.syncPostHogUser.mockClear();
    posthogMocks.captureEvent.mockClear();
    posthogMocks.consumeRecentSignup.mockClear();
    posthogMocks.consumeRecentSignup.mockReturnValue(true);
  });

  it("counts positive quantities only", () => {
    expect(countActivePicks({ "PIN-A": 2, "PIN-B": 0, bad: Number.NaN })).toBe(1);
  });

  it("captures qr_picks_saved with explicit new-user flag", () => {
    captureQrPicksSaved({
      user: { uid: "u1" },
      quantities: { "PIN-A": 2, "PIN-B": 1 },
      rowsWritten: 2,
      source: { utm_source: "qr", utm_campaign: "nexus-2026" },
      isNewUser: false,
    });
    expect(posthogMocks.syncPostHogUser).toHaveBeenCalledWith({ uid: "u1" });
    expect(posthogMocks.captureEvent).toHaveBeenCalledWith(QR_PICKS_SAVED, {
      pick_count: 2,
      rows_written: 2,
      utm_source: "qr",
      utm_campaign: "nexus-2026",
      is_new_user: false,
    });
    expect(posthogMocks.consumeRecentSignup).not.toHaveBeenCalled();
  });

  it("consumes recent signup when isNewUser is omitted and user uid is present", () => {
    captureQrPicksSaved({
      user: { uid: "u2" },
      quantities: { "PIN-A": 1 },
      rowsWritten: 1,
      source: {},
    });
    expect(posthogMocks.consumeRecentSignup).toHaveBeenCalledWith({ uid: "u2" });
    expect(posthogMocks.captureEvent).toHaveBeenCalledWith(
      QR_PICKS_SAVED,
      expect.objectContaining({ is_new_user: true }),
    );
  });

  it("does not consume recent signup when user uid is missing", () => {
    posthogMocks.consumeRecentSignup.mockReturnValue(true);
    captureQrPicksSaved({
      quantities: { "PIN-A": 1 },
      rowsWritten: 1,
      source: {},
    });
    expect(posthogMocks.consumeRecentSignup).not.toHaveBeenCalled();
    expect(posthogMocks.captureEvent).toHaveBeenCalledWith(
      QR_PICKS_SAVED,
      expect.objectContaining({ is_new_user: false }),
    );
  });
});
