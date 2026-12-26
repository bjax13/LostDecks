import { setCollectionTradeFlag } from "./collectionMutations";

const getDocs = jest.fn();

jest.mock("firebase/firestore", () => ({
  collection: jest.fn(() => "collections-ref"),
  query: jest.fn((...args) => args),
  where: jest.fn(),
  getDocs: (...args: unknown[]) => getDocs(...args),
  addDoc: jest.fn(),
  updateDoc: jest.fn(),
  deleteDoc: jest.fn(),
  deleteField: jest.fn(),
  serverTimestamp: jest.fn(),
}));

jest.mock("../lib/firebase", () => ({ db: {} }));

const user = { uid: "user-123" } as never;

describe("setCollectionTradeFlag", () => {
  beforeEach(() => {
    getDocs.mockReset();
  });

  it("refuses to set a trade flag on a retired pin", async () => {
    const retiredPin = {
      id: "PIN-CPS4-03",
      collectibleType: "pin",
      category: "pin",
    };

    await expect(
      setCollectionTradeFlag(user, { card: retiredPin as never, tradeFlag: "iso" }),
    ).rejects.toThrow("This pin is no longer listed.");
    expect(getDocs).not.toHaveBeenCalled();
  });
});
