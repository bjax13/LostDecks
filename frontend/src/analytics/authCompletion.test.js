import { beforeEach, describe, expect, it, vi } from "vitest";

const posthogMocks = vi.hoisted(() => ({
  syncPostHogUser: vi.fn(),
  captureEvent: vi.fn(),
  markRecentSignup: vi.fn(),
}));

vi.mock("firebase/auth", () => ({
  getAdditionalUserInfo: vi.fn(),
}));

vi.mock("./posthog.js", () => posthogMocks);

import { getAdditionalUserInfo } from "firebase/auth";
import {
  captureLoginCompleted,
  captureProviderAuthCompletion,
  captureSignupCompleted,
  resolveAuthIsNewUser,
} from "./authCompletion.js";
import { LOGIN_COMPLETED, SIGNUP_COMPLETED } from "./events.js";

const user = { uid: "u1", metadata: { creationTime: "t1", lastSignInTime: "t2" } };

describe("resolveAuthIsNewUser", () => {
  beforeEach(() => {
    vi.mocked(getAdditionalUserInfo).mockReset();
  });

  it("prefers getAdditionalUserInfo when isNewUser is true", () => {
    getAdditionalUserInfo.mockReturnValue({ isNewUser: true });
    expect(resolveAuthIsNewUser({ user })).toBe(true);
  });

  it("prefers getAdditionalUserInfo when isNewUser is false", () => {
    getAdditionalUserInfo.mockReturnValue({ isNewUser: false });
    const newish = {
      uid: "u2",
      metadata: { creationTime: "same", lastSignInTime: "same" },
    };
    expect(resolveAuthIsNewUser({ user: newish })).toBe(false);
  });

  it("uses metadata when isNewUser is missing and creation matches last sign-in", () => {
    getAdditionalUserInfo.mockReturnValue({});
    expect(
      resolveAuthIsNewUser({
        user: { uid: "u3", metadata: { creationTime: "same", lastSignInTime: "same" } },
      }),
    ).toBe(true);
  });

  it("treats returning users as login when metadata differs", () => {
    getAdditionalUserInfo.mockReturnValue(null);
    expect(resolveAuthIsNewUser({ user })).toBe(false);
  });
});

describe("captureAuthCompletion helpers", () => {
  beforeEach(() => {
    posthogMocks.syncPostHogUser.mockClear();
    posthogMocks.captureEvent.mockClear();
    posthogMocks.markRecentSignup.mockClear();
  });

  it("identifies before signup_completed and marks recent signup", () => {
    captureSignupCompleted(user, "password");
    expect(posthogMocks.syncPostHogUser).toHaveBeenCalledWith(user);
    expect(posthogMocks.captureEvent).toHaveBeenCalledWith(SIGNUP_COMPLETED, {
      method: "password",
    });
    expect(posthogMocks.markRecentSignup).toHaveBeenCalledWith("u1");
  });

  it("identifies before login_completed without recent signup marker", () => {
    captureLoginCompleted(user, "password");
    expect(posthogMocks.syncPostHogUser).toHaveBeenCalledWith(user);
    expect(posthogMocks.captureEvent).toHaveBeenCalledWith(LOGIN_COMPLETED, { method: "password" });
    expect(posthogMocks.markRecentSignup).not.toHaveBeenCalled();
  });

  it("routes provider results to signup or login", () => {
    getAdditionalUserInfo.mockReturnValue({ isNewUser: true });
    captureProviderAuthCompletion({ user }, "google.com");
    expect(posthogMocks.captureEvent).toHaveBeenCalledWith(SIGNUP_COMPLETED, {
      method: "google.com",
    });

    posthogMocks.captureEvent.mockClear();
    getAdditionalUserInfo.mockReturnValue({ isNewUser: false });
    captureProviderAuthCompletion({ user }, "google.com");
    expect(posthogMocks.captureEvent).toHaveBeenCalledWith(LOGIN_COMPLETED, {
      method: "google.com",
    });
  });
});
