const captureMock = jest.fn();
const identifyMock = jest.fn();
const resetMock = jest.fn();
const isFeatureEnabledMock = jest.fn(() => true);
const useFeatureFlagEnabledMock = jest.fn(
  (_flag: string, defaultValue?: boolean) => defaultValue ?? true,
);

jest.mock("posthog-react-native", () => ({
  __esModule: true,
  default: jest.fn().mockImplementation(() => ({
    capture: captureMock,
    identify: identifyMock,
    reset: resetMock,
    isFeatureEnabled: isFeatureEnabledMock,
  })),
  useFeatureFlagEnabled: (...args: unknown[]) => useFeatureFlagEnabledMock(...args),
}));

jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

describe("posthog analytics", () => {
  const originalKey = process.env.EXPO_PUBLIC_POSTHOG_KEY;

  beforeEach(() => {
    jest.resetModules();
    captureMock.mockClear();
    identifyMock.mockClear();
    resetMock.mockClear();
    isFeatureEnabledMock.mockClear();
    isFeatureEnabledMock.mockReturnValue(true);
    useFeatureFlagEnabledMock.mockClear();
    useFeatureFlagEnabledMock.mockImplementation(
      (_flag: string, defaultValue?: boolean) => defaultValue ?? true,
    );
    delete process.env.EXPO_PUBLIC_POSTHOG_KEY;
    delete process.env.EXPO_PUBLIC_POSTHOG_HOST;
  });

  afterAll(() => {
    if (originalKey !== undefined) {
      process.env.EXPO_PUBLIC_POSTHOG_KEY = originalKey;
    }
  });

  it("isAiPhotoImportEnabled defaults to true when PostHog is not configured", async () => {
    const { isAiPhotoImportEnabled } = await import("./posthog");
    expect(isAiPhotoImportEnabled()).toBe(true);
  });

  it("isAiPhotoImportEnabled stays true while the flag is unresolved", async () => {
    process.env.EXPO_PUBLIC_POSTHOG_KEY = "phc_test";
    isFeatureEnabledMock.mockImplementation((_key, options) => options?.defaultValue ?? false);
    const { initPostHog, isAiPhotoImportEnabled } = await import("./posthog");
    initPostHog();
    expect(isAiPhotoImportEnabled()).toBe(true);
    expect(isFeatureEnabledMock).toHaveBeenCalledWith("ai-photo-import", { defaultValue: true });
  });

  it("isAiPhotoImportEnabled respects explicit false from PostHog", async () => {
    process.env.EXPO_PUBLIC_POSTHOG_KEY = "phc_test";
    isFeatureEnabledMock.mockReturnValue(false);
    const { initPostHog, isAiPhotoImportEnabled } = await import("./posthog");
    initPostHog();
    expect(isAiPhotoImportEnabled()).toBe(false);
    expect(isFeatureEnabledMock).toHaveBeenCalledWith("ai-photo-import", { defaultValue: true });
  });

  it("does not init when the project key is missing", async () => {
    const PostHog = (await import("posthog-react-native")).default;
    const { initPostHog, captureEvent } = await import("./posthog");
    initPostHog();
    expect(PostHog).not.toHaveBeenCalled();
    captureEvent("test_event");
    expect(captureMock).not.toHaveBeenCalled();
  });

  it("captures events and screens after init", async () => {
    process.env.EXPO_PUBLIC_POSTHOG_KEY = "phc_test";
    process.env.EXPO_PUBLIC_POSTHOG_HOST = "https://us.i.posthog.com";
    const PostHog = (await import("posthog-react-native")).default;
    const { initPostHog, captureEvent, capturePostHogScreen } = await import("./posthog");
    initPostHog();
    expect(PostHog).toHaveBeenCalledWith(
      "phc_test",
      expect.objectContaining({
        host: "https://us.i.posthog.com",
        personProfiles: "identified_only",
      }),
    );
    captureEvent("item_added", { skuId: "PIN-1", quantity: 1, source: "collectibles" });
    expect(captureMock).toHaveBeenCalledWith("item_added", {
      skuId: "PIN-1",
      quantity: 1,
      source: "collectibles",
    });
    capturePostHogScreen("/matches");
    expect(captureMock).toHaveBeenCalledWith("$pageview", { $current_url: "/matches" });
  });

  it("identifies and resets on auth sync", async () => {
    process.env.EXPO_PUBLIC_POSTHOG_KEY = "phc_test";
    const { initPostHog, syncPostHogUser, resetPostHogUser } = await import("./posthog");
    initPostHog();
    await syncPostHogUser({ uid: "user-a" } as never);
    expect(identifyMock).toHaveBeenCalledWith("user-a");
    await resetPostHogUser();
    expect(resetMock).toHaveBeenCalled();
  });
});
