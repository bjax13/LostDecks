import { beforeEach, describe, expect, it, vi } from "vitest";

const initMock = vi.fn();
const captureMock = vi.fn();
const captureExceptionMock = vi.fn();
const identifyMock = vi.fn();
const resetMock = vi.fn();
const displaySurveyMock = vi.fn();
const getSurveysMock = vi.fn((callback) => {
  callback([{ id: "survey-test-id" }], { isLoaded: true });
});

vi.mock("posthog-js", () => ({
  default: {
    init: initMock,
    capture: captureMock,
    captureException: captureExceptionMock,
    identify: identifyMock,
    reset: resetMock,
    displaySurvey: displaySurveyMock,
    getSurveys: getSurveysMock,
  },
  DisplaySurveyType: { Popover: "Popover", Inline: "Inline" },
}));

describe("posthog analytics", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.unstubAllEnvs();
    initMock.mockClear();
    captureMock.mockClear();
    captureExceptionMock.mockClear();
    identifyMock.mockClear();
    resetMock.mockClear();
    displaySurveyMock.mockClear();
    getSurveysMock.mockClear();
    getSurveysMock.mockImplementation((callback) => {
      callback([{ id: "survey-test-id" }], { isLoaded: true });
    });
    window.localStorage.clear();
  });

  it("does not init when the project key is missing", async () => {
    vi.stubEnv("VITE_POSTHOG_KEY", "");
    const { initPostHog } = await import("./posthog.js");
    initPostHog();
    expect(initMock).not.toHaveBeenCalled();
  });

  it("returns an empty feedback survey id when unset", async () => {
    vi.stubEnv("VITE_POSTHOG_SURVEY_ID", "");
    const { getPostHogFeedbackSurveyId } = await import("./posthog.js");
    expect(getPostHogFeedbackSurveyId()).toBe("");
  });

  it("returns the configured feedback survey id", async () => {
    vi.stubEnv("VITE_POSTHOG_SURVEY_ID", "survey-test-id");
    const { getPostHogFeedbackSurveyId } = await import("./posthog.js");
    expect(getPostHogFeedbackSurveyId()).toBe("survey-test-id");
  });

  it("inits when the project key is set", async () => {
    vi.stubEnv("VITE_POSTHOG_KEY", "phc_test");
    vi.stubEnv("VITE_POSTHOG_HOST", "https://us.i.posthog.com");
    const { initPostHog } = await import("./posthog.js");
    initPostHog();
    expect(initMock).toHaveBeenCalledWith(
      "phc_test",
      expect.objectContaining({
        api_host: "https://us.i.posthog.com",
        capture_pageview: false,
        capture_exceptions: true,
        disable_surveys_automatic_display: true,
        advanced_enable_surveys: true,
      }),
    );
  });

  it("captures exceptions only after init", async () => {
    vi.stubEnv("VITE_POSTHOG_KEY", "");
    const { initPostHog, capturePostHogException } = await import("./posthog.js");
    const err = new Error("boom");
    initPostHog();
    capturePostHogException(err, { source: "test" });
    expect(captureExceptionMock).not.toHaveBeenCalled();

    vi.resetModules();
    vi.unstubAllEnvs();
    vi.stubEnv("VITE_POSTHOG_KEY", "phc_test");
    const { initPostHog: init2, capturePostHogException: capture2 } = await import("./posthog.js");
    init2();
    capture2(err, { source: "test" });
    expect(captureExceptionMock).toHaveBeenCalledWith(err, { source: "test" });
  });

  it("opens the configured feedback survey via displaySurvey", async () => {
    vi.stubEnv("VITE_POSTHOG_KEY", "phc_test");
    vi.stubEnv("VITE_POSTHOG_SURVEY_ID", "survey-test-id");
    const { initPostHog, openPostHogFeedbackSurvey } = await import("./posthog.js");
    initPostHog();
    openPostHogFeedbackSurvey();
    expect(displaySurveyMock).toHaveBeenCalledWith(
      "survey-test-id",
      expect.objectContaining({
        displayType: "Popover",
        ignoreConditions: true,
        ignoreDelay: true,
      }),
    );
  });

  it("does not open a survey without a survey id", async () => {
    vi.stubEnv("VITE_POSTHOG_KEY", "phc_test");
    vi.stubEnv("VITE_POSTHOG_SURVEY_ID", "");
    const { initPostHog, openPostHogFeedbackSurvey } = await import("./posthog.js");
    initPostHog();
    openPostHogFeedbackSurvey();
    expect(displaySurveyMock).not.toHaveBeenCalled();
  });

  it("does not open a stopped or missing feedback survey", async () => {
    vi.stubEnv("VITE_POSTHOG_KEY", "phc_test");
    vi.stubEnv("VITE_POSTHOG_SURVEY_ID", "survey-test-id");
    getSurveysMock.mockImplementation((callback) => {
      callback([{ id: "survey-test-id", end_date: "2020-01-01T00:00:00.000Z" }], {
        isLoaded: true,
      });
    });
    const { initPostHog, openPostHogFeedbackSurvey } = await import("./posthog.js");
    initPostHog();
    openPostHogFeedbackSurvey();
    expect(displaySurveyMock).not.toHaveBeenCalled();
  });

  it("reports feedback survey availability from getSurveys", async () => {
    vi.stubEnv("VITE_POSTHOG_KEY", "phc_test");
    vi.stubEnv("VITE_POSTHOG_SURVEY_ID", "survey-test-id");
    const { initPostHog, fetchPostHogFeedbackSurveyAvailability } = await import("./posthog.js");
    initPostHog();
    await expect(fetchPostHogFeedbackSurveyAvailability()).resolves.toBe(true);

    getSurveysMock.mockImplementation((callback) => {
      callback([], { isLoaded: true });
    });
    await expect(fetchPostHogFeedbackSurveyAvailability()).resolves.toBe(false);
  });

  it("captures pageviews only after init", async () => {
    vi.stubEnv("VITE_POSTHOG_KEY", "");
    const { initPostHog, capturePostHogPageView } = await import("./posthog.js");
    initPostHog();
    capturePostHogPageView();
    expect(captureMock).not.toHaveBeenCalled();

    vi.resetModules();
    vi.unstubAllEnvs();
    vi.stubEnv("VITE_POSTHOG_KEY", "phc_test");
    const { initPostHog: init2, capturePostHogPageView: capture2 } = await import("./posthog.js");
    init2();
    capture2();
    expect(captureMock).toHaveBeenCalledWith(
      "$pageview",
      expect.objectContaining({ $current_url: expect.any(String) }),
    );
  });

  it("identifies signed-in users and does not reset on null", async () => {
    vi.stubEnv("VITE_POSTHOG_KEY", "phc_test");
    const { initPostHog, syncPostHogUser } = await import("./posthog.js");
    initPostHog();
    syncPostHogUser({
      uid: "u1",
      email: "a@b.c",
      displayName: "Ada",
    });
    expect(identifyMock).toHaveBeenCalledWith("u1");
    expect(identifyMock).toHaveBeenCalledTimes(1);
    expect(window.localStorage.getItem("shardstash.posthogUid")).toBe("u1");
    syncPostHogUser(null);
    expect(resetMock).not.toHaveBeenCalled();
  });

  it("resets when resetPostHogUser is called", async () => {
    vi.stubEnv("VITE_POSTHOG_KEY", "phc_test");
    const { initPostHog, resetPostHogUser, syncPostHogUser } = await import("./posthog.js");
    initPostHog();
    syncPostHogUser({ uid: "u1", email: "a@b.c", displayName: "Ada" });
    resetPostHogUser();
    expect(resetMock).toHaveBeenCalled();
    expect(window.localStorage.getItem("shardstash.posthogUid")).toBeNull();
  });

  it("resets then identifies when switching accounts", async () => {
    vi.stubEnv("VITE_POSTHOG_KEY", "phc_test");
    const { initPostHog, syncPostHogUser } = await import("./posthog.js");
    initPostHog();
    syncPostHogUser({ uid: "u1", email: "a@b.c", displayName: "Ada" });
    resetMock.mockClear();
    identifyMock.mockClear();
    syncPostHogUser({ uid: "u2", email: "b@c.d", displayName: "Bob" });
    expect(resetMock).toHaveBeenCalledTimes(1);
    expect(identifyMock).toHaveBeenCalledWith("u2");
    expect(window.localStorage.getItem("shardstash.posthogUid")).toBe("u2");
  });

  it("captureEvent no-ops before init and captures after", async () => {
    vi.stubEnv("VITE_POSTHOG_KEY", "");
    const { initPostHog, captureEvent } = await import("./posthog.js");
    initPostHog();
    captureEvent("signup_completed", { method: "password" });
    expect(captureMock).not.toHaveBeenCalled();

    vi.resetModules();
    vi.unstubAllEnvs();
    window.localStorage.clear();
    vi.stubEnv("VITE_POSTHOG_KEY", "phc_test");
    const { initPostHog: init2, captureEvent: capture2 } = await import("./posthog.js");
    init2();
    capture2("signup_completed", { method: "password" });
    expect(captureMock).toHaveBeenCalledWith("signup_completed", { method: "password" });
  });

  it("isAiPhotoImportEnabled defaults to true when PostHog is not configured", async () => {
    vi.stubEnv("VITE_POSTHOG_KEY", "");
    const { isAiPhotoImportEnabled } = await import("./posthog.js");
    expect(isAiPhotoImportEnabled()).toBe(true);
  });

  it("marks and consumes a recent signup within the window for the same uid", async () => {
    vi.stubEnv("VITE_POSTHOG_KEY", "phc_test");
    const { markRecentSignup, consumeRecentSignup, resetPostHogUser } = await import(
      "./posthog.js"
    );
    const now = 1_700_000_000_000;
    markRecentSignup("user-a");
    expect(consumeRecentSignup({ uid: "user-a", now })).toBe(true);
    expect(consumeRecentSignup({ uid: "user-a", now })).toBe(false);

    markRecentSignup("user-a");
    expect(consumeRecentSignup({ uid: "user-b", now })).toBe(false);

    markRecentSignup("user-a");
    resetPostHogUser();
    expect(consumeRecentSignup({ uid: "user-a", now })).toBe(false);
  });

  it("expires recent signup after 30 minutes", async () => {
    vi.useFakeTimers();
    vi.stubEnv("VITE_POSTHOG_KEY", "phc_test");
    const start = 1_700_000_000_000;
    vi.setSystemTime(start);
    const { markRecentSignup, consumeRecentSignup } = await import("./posthog.js");
    markRecentSignup("user-a");
    vi.setSystemTime(start + 31 * 60 * 1000);
    expect(consumeRecentSignup({ uid: "user-a" })).toBe(false);
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it("resetPostHogUser calls reset after init and no-ops before", async () => {
    vi.stubEnv("VITE_POSTHOG_KEY", "");
    const { initPostHog, resetPostHogUser } = await import("./posthog.js");
    initPostHog();
    resetPostHogUser();
    expect(resetMock).not.toHaveBeenCalled();

    vi.resetModules();
    vi.unstubAllEnvs();
    vi.stubEnv("VITE_POSTHOG_KEY", "phc_test");
    const { initPostHog: init2, resetPostHogUser: reset2 } = await import("./posthog.js");
    init2();
    reset2();
    expect(resetMock).toHaveBeenCalled();
  });
});
