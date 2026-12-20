import { compareCollectibles } from "./compareCollectibles";

const storyA = {
  id: "LT24-ELS-01",
  category: "story",
  storyTitle: "A",
  number: 1,
  displayName: "A",
  searchTokens: "",
  finishes: [],
};
const storyB = { ...storyA, id: "LT24-ELS-02", number: 2 };

describe("compareCollectibles", () => {
  it("sorts by number ascending", () => {
    expect(compareCollectibles(storyA, storyB, "number", "asc")).toBeLessThan(0);
    expect(compareCollectibles(storyA, storyB, "number", "desc")).toBeGreaterThan(0);
  });
});
