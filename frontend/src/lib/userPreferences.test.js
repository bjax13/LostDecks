import { describe, expect, it, vi } from "vitest";
import {
  DEFAULT_DISCORD_CHANNEL,
  DEFAULT_USER_PREFERENCES,
  isValidTradingEmail,
  MATCH_CONTACT_SHARING,
  normalizeMatchContactSharing,
  normalizeUserPreferences,
  subscribeUserPreferences,
  updateUserPreferences,
} from "./userPreferences.js";

describe("userPreferences normalization", () => {
  it("returns defaults for missing or invalid data", () => {
    expect(normalizeUserPreferences(null)).toEqual(DEFAULT_USER_PREFERENCES);
    expect(normalizeUserPreferences(undefined)).toEqual(DEFAULT_USER_PREFERENCES);
    expect(normalizeUserPreferences("nope")).toEqual(DEFAULT_USER_PREFERENCES);
  });

  it("normalizes contact sharing fields and trims strings", () => {
    expect(
      normalizeUserPreferences({
        matchingOptOut: true,
        matchContactSharing: "tradingEmail",
        tradingEmail: "  trade@example.com  ",
        discordHandle: "  stormlight  ",
        discordChannel: "  Cosmere Trades  ",
      }),
    ).toEqual({
      matchingOptOut: true,
      matchLanes: { dun: true, foil: true, pins: true },
      matchKeep: { dun: 1, foil: 1, pins: 1 },
      matchContactSharing: MATCH_CONTACT_SHARING.TRADING_EMAIL,
      tradingEmail: "trade@example.com",
      discordHandle: "stormlight",
      discordChannel: "Cosmere Trades",
      matchCountry: "",
      matchRegion: "",
      publicShareId: "",
    });
  });

  it("falls back to default discord channel and contact sharing", () => {
    expect(
      normalizeUserPreferences({
        matchContactSharing: "sms",
        discordChannel: "   ",
      }),
    ).toEqual({
      matchingOptOut: false,
      matchLanes: { dun: true, foil: true, pins: true },
      matchKeep: { dun: 1, foil: 1, pins: 1 },
      matchContactSharing: MATCH_CONTACT_SHARING.NONE,
      tradingEmail: "",
      discordHandle: "",
      discordChannel: DEFAULT_DISCORD_CHANNEL,
      matchCountry: "",
      matchRegion: "",
      publicShareId: "",
    });
  });

  it("keeps a known country and state and drops free text or a mismatched state", () => {
    expect(
      normalizeUserPreferences({
        matchCountry: " us ",
        matchRegion: "us-ut",
      }),
    ).toMatchObject({
      matchCountry: "US",
      matchRegion: "US-UT",
    });
    expect(
      normalizeUserPreferences({
        matchCountry: "California",
        matchRegion: "Utah",
      }),
    ).toMatchObject({
      matchCountry: "",
      matchRegion: "",
    });
    expect(
      normalizeUserPreferences({
        matchCountry: "CA",
        matchRegion: "US-UT",
      }).matchRegion,
    ).toBe("");
  });

  it("defaults missing match keep to 1 and clamps values outside 1 to 3", () => {
    expect(normalizeUserPreferences({}).matchKeep).toEqual({
      dun: 1,
      foil: 1,
      pins: 1,
    });
    expect(
      normalizeUserPreferences({
        matchKeep: { dun: 2, foil: 0, pins: 9 },
      }).matchKeep,
    ).toEqual({
      dun: 2,
      foil: 1,
      pins: 1,
    });
  });

  it("defaults missing match lanes to enabled and keeps explicit false", () => {
    expect(normalizeUserPreferences({}).matchLanes).toEqual({
      dun: true,
      foil: true,
      pins: true,
    });
    expect(
      normalizeUserPreferences({
        matchLanes: { dun: false, pins: "nope" },
      }).matchLanes,
    ).toEqual({
      dun: false,
      foil: true,
      pins: true,
    });
  });

  it("validates trading emails lightly", () => {
    expect(isValidTradingEmail("trade@example.com")).toBe(true);
    expect(isValidTradingEmail("corbyagain+test1@gmail.com")).toBe(true);
    expect(isValidTradingEmail(" not-an-email ")).toBe(false);
    expect(isValidTradingEmail("")).toBe(false);
    expect(isValidTradingEmail("trade@example.com?subject=phish")).toBe(false);
    expect(isValidTradingEmail("collector;cc=attacker@example.com")).toBe(false);
    expect(isValidTradingEmail("a,b@example.com")).toBe(false);
    expect(isValidTradingEmail("name:alias@example.com")).toBe(false);
    expect(isValidTradingEmail("a%3Battacker@example.com")).toBe(false);
    expect(normalizeMatchContactSharing("discord")).toBe(MATCH_CONTACT_SHARING.DISCORD);
    expect(normalizeMatchContactSharing("trueEmail")).toBe(MATCH_CONTACT_SHARING.TRUE_EMAIL);
    expect(normalizeMatchContactSharing("none")).toBe(MATCH_CONTACT_SHARING.NONE);
    expect(normalizeMatchContactSharing(undefined)).toBe(MATCH_CONTACT_SHARING.NONE);
    expect(isValidTradingEmail(null)).toBe(false);
  });

  it("returns default preferences when there is no signed-in user", () => {
    const onNext = vi.fn();
    const unsubscribe = subscribeUserPreferences("", onNext);
    expect(onNext).toHaveBeenCalledWith(DEFAULT_USER_PREFERENCES);
    expect(unsubscribe()).toBeUndefined();
  });

  it("rejects preference updates without a user id", async () => {
    await expect(updateUserPreferences("", { matchingOptOut: true })).rejects.toThrow(
      /Firestore is not configured|User is required/,
    );
  });
});
