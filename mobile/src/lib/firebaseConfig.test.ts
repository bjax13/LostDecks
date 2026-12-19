import { firebaseConfigIsComplete, resolveFirebaseConfig } from "./firebaseConfig";

describe("firebaseConfig", () => {
  it("loads bundled public defaults when env is unset", () => {
    const config = resolveFirebaseConfig();
    expect(firebaseConfigIsComplete(config)).toBe(true);
    expect(config.projectId).toBe("storydeck-16");
    expect(config.authDomain).toBe("shardstash.web.app");
  });
});
