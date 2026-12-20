import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  clearPendingPicks,
  loadPendingPicks,
  mergePickRows,
  savePendingPicks,
} from "./pendingPicks";

jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

describe("pendingPicks", () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it("saves and loads pending picks with utm source", async () => {
    await expect(
      savePendingPicks(
        { "pin-cf-01": 2, "PIN-CF-02": 1 },
        { utm_source: "qr", utm_campaign: "nexus-2026" },
      ),
    ).resolves.toBe(true);

    const loaded = await loadPendingPicks({ now: Date.now() });
    expect(loaded).toMatchObject({
      version: 1,
      source: { utm_source: "qr", utm_campaign: "nexus-2026" },
      quantities: { "PIN-CF-01": 2, "PIN-CF-02": 1 },
    });
    expect(typeof loaded?.savedAt).toBe("number");
  });

  it("returns null when older than 7 days", async () => {
    await savePendingPicks({ "PIN-CF-01": 1 });
    const raw = await AsyncStorage.getItem("pendingPinPicks");
    if (!raw) throw new Error("expected storage");
    const parsed = JSON.parse(raw);
    parsed.savedAt = Date.now() - 8 * 24 * 60 * 60 * 1000;
    await AsyncStorage.setItem("pendingPinPicks", JSON.stringify(parsed));

    await expect(loadPendingPicks({ now: Date.now() })).resolves.toBeNull();
    await expect(AsyncStorage.getItem("pendingPinPicks")).resolves.toBeNull();
  });

  it("mergePickRows only raises quantity", () => {
    const rows = mergePickRows({ "PIN-CF-01": 2 }, [{ skuId: "PIN-CF-01", quantity: 3 }]);
    expect(rows).toEqual([]);
    const need = mergePickRows({ "PIN-CF-01": 4 }, [
      { skuId: "PIN-CF-01", quantity: 1, id: "doc1" },
    ]);
    expect(need).toEqual([{ skuId: "PIN-CF-01", quantity: 4 }]);
  });

  it("clearPendingPicks removes storage", async () => {
    await savePendingPicks({ "PIN-CF-01": 1 });
    await clearPendingPicks();
    await expect(AsyncStorage.getItem("pendingPinPicks")).resolves.toBeNull();
  });
});
