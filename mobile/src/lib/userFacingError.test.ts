import { getUserFacingError } from "./userFacingError";

describe("getUserFacingError", () => {
  it("maps known firestore codes", () => {
    expect(getUserFacingError({ code: "permission-denied" })).toMatch(/permission/i);
  });

  it("hides raw Firebase strings", () => {
    expect(getUserFacingError({ message: "Firebase: Error (auth/network-request-failed)." })).toBe(
      "Something went wrong. Please try again.",
    );
  });

  it("keeps short custom messages", () => {
    expect(getUserFacingError(new Error("Could not load collection"))).toBe(
      "Could not load collection",
    );
  });
});
