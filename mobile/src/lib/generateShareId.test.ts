/** @jest-environment node */

jest.mock("./firebase", () => ({ db: null }));
jest.mock("../collection/isoUftPost", () => ({
  buildIsoUftSkuLists: () => ({ iso: [], uft: [] }),
}));
jest.mock("./userPreferences", () => ({ updateUserPreferences: jest.fn() }));

import { generateShareId } from "./tradeShares";

describe("generateShareId", () => {
  it("returns url-safe ids", () => {
    const id = generateShareId(9);
    expect(id).toHaveLength(9);
    expect(id).toMatch(/^[0-9A-Za-z]+$/);
  });
});
