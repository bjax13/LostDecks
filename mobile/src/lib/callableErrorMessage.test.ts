import { getCallableErrorMessage } from "./callableErrorMessage";

describe("getCallableErrorMessage", () => {
  it("prefers callable details over message", () => {
    expect(
      getCallableErrorMessage({
        message: "internal",
        details: "You've reached today's AI photo import limit (5 photos). Try again tomorrow.",
      }),
    ).toMatch(/today's AI photo import limit/);
  });

  it("uses message when details are absent", () => {
    expect(
      getCallableErrorMessage({ message: "Could not analyze photos. Please try again." }),
    ).toBe("Could not analyze photos. Please try again.");
  });

  it("falls back for generic Firebase client errors", () => {
    expect(
      getCallableErrorMessage(
        { message: "Firebase: internal" },
        "Could not analyze the photos. Check your connection and try again.",
      ),
    ).toBe("Could not analyze the photos. Check your connection and try again.");
  });
});
