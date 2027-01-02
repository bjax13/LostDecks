import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildIsoUftPost,
  buildIsoUftPostTree,
  buildIsoUftSkuLists,
  buildMatchesEmptyActionCandidates,
  buildShareUrl,
  DEFAULT_DISCORD_HEADING,
  DEFAULT_EXCLUDED_SECTION_IDS,
  DISCORD_MESSAGE_CHAR_LIMIT,
  escapeDiscordMarkdownContent,
  formatIsoUftPost,
  formatIsoUftPostWithDiscordChunks,
  getDefaultExcludedIds,
  SHORTHAND_STORY_PREFIX,
  splitDiscordIsoUftPost,
  splitDiscordPostSegments,
} from "./isoUftPost.js";

const collectiblesState = vi.hoisted(() => ({
  skus: [],
  stories: [{ title: "Zeta" }, { title: "Alpha" }],
  cardById: {},
}));

vi.mock("../../../data/collectibles", () => ({
  get datasetSkus() {
    return collectiblesState.skus;
  },
  get datasetStories() {
    return collectiblesState.stories;
  },
  getCollectibleRecord: (cardId) => collectiblesState.cardById[cardId] ?? null,
}));

describe("isoUftPost", () => {
  beforeEach(() => {
    collectiblesState.stories = [{ title: "Zeta" }, { title: "Alpha" }];
    collectiblesState.skus = [
      { skuId: "owned-story-foil", cardId: "c-owned-sf", finish: "FOIL" },
      { skuId: "iso-story-foil", cardId: "c-iso-sf", finish: "FOIL" },
      { skuId: "uft-story-foil", cardId: "c-uft-sf", finish: "FOIL" },
      { skuId: "iso-herald-dun", cardId: "c-iso-hd", finish: "DUN" },
      { skuId: "uft-nonsense-variant", cardId: "c-uft-ns", finish: "FOIL" },
      { skuId: "uft-nonsense-plain", cardId: "c-uft-ns2", finish: "DUN" },
    ];
    collectiblesState.cardById = {
      "c-owned-sf": { category: "story", number: 8, storyTitle: "Alpha" },
      "c-iso-sf": { category: "story", number: 9, storyTitle: "Alpha" },
      "c-uft-sf": { category: "story", number: 10, storyTitle: "Zeta" },
      "c-iso-hd": {
        category: "herald",
        number: Number.NaN,
        displayName: "Test Herald",
        storyTitle: "Alpha",
      },
      "c-uft-ns": {
        category: "nonsense",
        number: 7,
        detail: "variant:  Sparkle ",
        storyTitle: "Zeta",
      },
      "c-uft-ns2": {
        category: "nonsense",
        number: 8,
        detail: "  standard variant  ",
        storyTitle: "Alpha",
      },
    };
  });

  const entries = [
    { skuId: "owned-story-foil", quantity: 1 },
    { skuId: "uft-story-foil", quantity: 3 },
    { skuId: "uft-nonsense-variant", count: 2 },
    { skuId: "uft-nonsense-plain", total: 4 },
    { skuId: "", quantity: 1 },
    { quantity: 2 },
    { skuId: "skip-zero", quantity: 0 },
  ];

  it("builds a nested tree with modes, sections, and story leaves", () => {
    const { tree, skippedEntries } = buildIsoUftPostTree(entries);

    expect(skippedEntries).toBe(2);
    expect(tree).toHaveLength(2);
    expect(tree[0]).toMatchObject({ id: "iso", label: "ISO" });
    expect(tree[1]).toMatchObject({ id: "uft", label: "UFT" });

    const isoStoryFoils = tree[0].children.find((section) => section.id === "iso:story-foils");
    expect(isoStoryFoils).toMatchObject({ label: "Story Foils" });
    expect(isoStoryFoils.children).toEqual([
      expect.objectContaining({
        id: "iso:story-foils:Alpha",
        label: "Alpha",
        line: "Alpha Foils: 9",
      }),
    ]);

    const uftSections = tree[1].children.map((section) => section.id);
    expect(uftSections).toEqual(
      expect.arrayContaining(["uft:story-foils", "uft:nonsense-foil", "uft:nonsense-dun"]),
    );

    const isoSectionIds = tree[0].children.map((section) => section.id);
    expect(isoSectionIds).toEqual(["iso:story-foils"]);
    expect(isoSectionIds).not.toContain("iso:heralds-dun");
  });

  it("does not list unowned SKUs from stories or finishes the user has not started", () => {
    collectiblesState.skus = [
      { skuId: "chm-01-dun", cardId: "c-chm-01", finish: "DUN" },
      { skuId: "chm-01-foil", cardId: "c-chm-01", finish: "FOIL" },
      { skuId: "chm-02-dun", cardId: "c-chm-02", finish: "DUN" },
      { skuId: "els-01-dun", cardId: "c-els-01", finish: "DUN" },
      { skuId: "herald-dun", cardId: "c-herald", finish: "DUN" },
    ];
    collectiblesState.cardById = {
      "c-chm-01": { category: "story", number: 1, storyTitle: "Chasm" },
      "c-chm-02": { category: "story", number: 2, storyTitle: "Chasm" },
      "c-els-01": { category: "story", number: 1, storyTitle: "Elsecaller" },
      "c-herald": { category: "herald", number: 1, displayName: "Herald", storyTitle: "Heralds" },
    };

    const { tree } = buildIsoUftPostTree([{ skuId: "chm-01-dun", quantity: 1 }]);
    const isoSectionIds = tree[0].children.map((section) => section.id);
    expect(isoSectionIds).toEqual(["iso:story-dun"]);

    expect(tree[0].children[0].children).toEqual([
      expect.objectContaining({
        id: "iso:story-dun:Chasm",
        line: "Chasm Dun: 2",
      }),
    ]);
    expect(tree[1].children).toHaveLength(0);
  });

  it("lists only extras as UFT and keeps owned SKUs out of ISO", () => {
    collectiblesState.skus = [
      { skuId: "chm-01-dun", cardId: "c-chm-01", finish: "DUN" },
      { skuId: "chm-02-dun", cardId: "c-chm-02", finish: "DUN" },
      { skuId: "chm-03-dun", cardId: "c-chm-03", finish: "DUN" },
    ];
    collectiblesState.cardById = {
      "c-chm-01": { category: "story", number: 1, storyTitle: "Chasm" },
      "c-chm-02": { category: "story", number: 2, storyTitle: "Chasm" },
      "c-chm-03": { category: "story", number: 3, storyTitle: "Chasm" },
    };

    const { text } = buildIsoUftPost([
      { skuId: "chm-01-dun", quantity: 1 },
      { skuId: "chm-02-dun", quantity: 3 },
    ]);

    const [isoBlock, uftBlock] = text.split("UFT:");
    expect(isoBlock).toMatch(/Chasm Dun: 3\b/);
    expect(isoBlock).not.toMatch(/Chasm Dun:.*\b1\b/);
    expect(isoBlock).not.toMatch(/Chasm Dun:.*\b2\b/);
    expect(uftBlock).toMatch(/Chasm Dun: 2\b/);
    expect(uftBlock).not.toMatch(/Chasm Dun:.*\b1\b/);
    expect(uftBlock).not.toMatch(/Chasm Dun:.*\b3\b/);
  });

  it("includes flagged finishes once, even when keep counts would skip them", () => {
    collectiblesState.skus = [
      { skuId: "chm-01-dun", cardId: "c-chm-01", finish: "DUN" },
      { skuId: "chm-01-foil", cardId: "c-chm-01", finish: "FOIL" },
      { skuId: "chm-02-dun", cardId: "c-chm-02", finish: "DUN" },
    ];
    collectiblesState.cardById = {
      "c-chm-01": { category: "story", number: 1, storyTitle: "Chasm" },
      "c-chm-02": { category: "story", number: 2, storyTitle: "Chasm" },
    };

    const { text } = buildIsoUftPost([
      { skuId: "chm-01-dun", quantity: 1, tradeFlag: "iso" },
      { skuId: "chm-01-foil", quantity: 1, tradeFlag: "uft" },
      { skuId: "chm-02-dun", quantity: 0, tradeFlag: "iso" },
    ]);

    const [isoBlock, uftBlock] = text.split("UFT:");
    expect(isoBlock).toMatch(/Chasm Dun: 1, 2\b/);
    expect(isoBlock.match(/\b1\b/g)).toHaveLength(1);
    expect(uftBlock).toMatch(/Chasm Foils: 1\b/);
    expect(uftBlock.match(/\b1\b/g)).toHaveLength(1);
  });

  it("omits other finishes of an owned card from ISO once that finish group is started", () => {
    collectiblesState.skus = [
      { skuId: "chm-01-dun", cardId: "c-chm-01", finish: "DUN" },
      { skuId: "chm-01-foil", cardId: "c-chm-01", finish: "FOIL" },
      { skuId: "chm-02-dun", cardId: "c-chm-02", finish: "DUN" },
      { skuId: "chm-02-foil", cardId: "c-chm-02", finish: "FOIL" },
      { skuId: "chm-03-dun", cardId: "c-chm-03", finish: "DUN" },
      { skuId: "chm-03-foil", cardId: "c-chm-03", finish: "FOIL" },
    ];
    collectiblesState.cardById = {
      "c-chm-01": { category: "story", number: 1, storyTitle: "Chasm" },
      "c-chm-02": { category: "story", number: 2, storyTitle: "Chasm" },
      "c-chm-03": { category: "story", number: 3, storyTitle: "Chasm" },
    };

    const { text } = buildIsoUftPost([
      { skuId: "chm-01-dun", quantity: 1 },
      { skuId: "chm-02-foil", quantity: 1 },
    ]);
    const [isoBlock] = text.split("UFT:");
    expect(isoBlock).toMatch(/Chasm Dun: 3\b/);
    expect(isoBlock).toMatch(/Chasm Foils: 3\b/);
    expect(isoBlock).not.toMatch(/Chasm Dun:.*\b1\b/);
    expect(isoBlock).not.toMatch(/Chasm Dun:.*\b2\b/);
    expect(isoBlock).not.toMatch(/Chasm Foils:.*\b1\b/);
    expect(isoBlock).not.toMatch(/Chasm Foils:.*\b2\b/);
  });

  it("omits empty sections from the tree", () => {
    collectiblesState.skus = [{ skuId: "uft-story-foil", cardId: "c-uft-sf", finish: "FOIL" }];
    collectiblesState.cardById = {
      "c-uft-sf": { category: "story", number: 10, storyTitle: "Zeta" },
    };

    const { tree } = buildIsoUftPostTree([{ skuId: "uft-story-foil", quantity: 3 }]);
    expect(tree[0].children).toHaveLength(0);
    expect(tree[1].children).toHaveLength(1);
    expect(tree[1].children[0].id).toBe("uft:story-foils");
  });

  it("formats the full post matching legacy output", () => {
    const { tree } = buildIsoUftPostTree(entries);
    const text = formatIsoUftPost(tree);

    expect(text).toContain("ISO:");
    expect(text).toContain("Story Foils:");
    expect(text).toMatch(/Alpha Foils: 9/);
    expect(text).toContain("UFT:");
    expect(text).toContain("Story Foils:");
    expect(text).toMatch(/Zeta Foils: 10/);
    expect(text).toMatch(/7\s+Sparkle/);
    expect(text).toMatch(/Alpha Nonsense: 8/);
  });

  it("omits an entire mode when excluded", () => {
    const { tree } = buildIsoUftPostTree(entries);
    const text = formatIsoUftPost(tree, new Set(["iso"]));

    expect(text).not.toContain("ISO:");
    expect(text).toContain("UFT:");
  });

  it("omits a section and its story lines when the section is excluded", () => {
    const { tree } = buildIsoUftPostTree(entries);
    const text = formatIsoUftPost(tree, new Set(["iso:story-foils", "iso:heralds-dun"]));

    const [isoBlock] = text.split("UFT:");
    expect(isoBlock).toContain("ISO:");
    expect(isoBlock).not.toContain("Story Foils:");
    expect(isoBlock).not.toMatch(/Alpha Foils:/);
    expect(isoBlock).not.toContain("Heralds (Dun):");
    expect(isoBlock).toContain("None needed yet.");
    expect(text).toContain("UFT:");
    expect(text).toContain("Story Foils:");
  });

  it("omits only an excluded story leaf", () => {
    const { tree } = buildIsoUftPostTree(entries);
    const text = formatIsoUftPost(tree, new Set(["uft:story-foils:Zeta"]));

    expect(text).toContain("UFT:");
    expect(text).not.toMatch(/Zeta Foils:/);
    expect(text).toMatch(/7\s+Sparkle/);
  });

  it("shows fallback when a mode is included but all sections are excluded", () => {
    const { tree } = buildIsoUftPostTree(entries);
    const excluded = new Set([
      "iso:story-foils",
      "iso:heralds-dun",
      "uft:story-foils",
      "uft:nonsense-foil",
      "uft:nonsense-dun",
    ]);
    const text = formatIsoUftPost(tree, excluded);

    expect(text).toContain("ISO:");
    expect(text).toContain("None needed yet.");
    expect(text).toContain("UFT:");
    expect(text).toContain("None available yet.");
  });

  it("buildIsoUftPost wrapper applies exclusions and returns skippedEntries", () => {
    const { text, skippedEntries } = buildIsoUftPost(entries, {
      excludedIds: new Set(["iso"]),
    });

    expect(skippedEntries).toBe(2);
    expect(text).not.toContain("ISO:");
    expect(text).toContain("UFT:");
  });

  it("getDefaultExcludedIds excludes only UFT Story Dun by default", () => {
    expect(DEFAULT_EXCLUDED_SECTION_IDS).toEqual(["uft:story-dun"]);
    expect(getDefaultExcludedIds()).toEqual(new Set(["uft:story-dun"]));
  });

  it("omits UFT Story Dun when default exclusions are applied", () => {
    collectiblesState.skus = [
      { skuId: "uft-story-dun", cardId: "c-uft-sd", finish: "DUN" },
      { skuId: "uft-story-foil", cardId: "c-uft-sf", finish: "FOIL" },
    ];
    collectiblesState.cardById = {
      "c-uft-sd": { category: "story", number: 3, storyTitle: "Alpha" },
      "c-uft-sf": { category: "story", number: 10, storyTitle: "Zeta" },
    };

    const { tree } = buildIsoUftPostTree([{ skuId: "uft-story-dun", quantity: 2 }]);
    const text = formatIsoUftPost(tree, getDefaultExcludedIds());

    expect(text).toContain("UFT:");
    expect(text).not.toContain("Story Dun:");
    expect(text).not.toMatch(/Alpha Dun:/);
  });

  it("appends a tracked footer URL when footerUrl is set", () => {
    const { tree } = buildIsoUftPostTree(entries);
    const text = formatIsoUftPost(tree, new Set(), {
      footerUrl: "https://shardstash.web.app/getting-started?utm_source=share",
    });
    expect(text).toContain(
      "Trade with me on ShardStash: https://shardstash.web.app/getting-started?utm_source=share",
    );
  });

  it("buildShareUrl targets getting-started or /t/:shareId with UTM params", () => {
    expect(buildShareUrl()).toBe(
      "https://shardstash.web.app/getting-started?utm_source=share&utm_medium=iso_uft&utm_campaign=iso_uft",
    );
    expect(buildShareUrl({ shareId: "abc123XYZ999", campaign: "iso_uft" })).toBe(
      "https://shardstash.web.app/t/abc123XYZ999?utm_source=share&utm_medium=iso_uft&utm_campaign=iso_uft",
    );
    expect(buildShareUrl({ shareId: "abc123", campaign: "trade_list", medium: "trade_list" })).toBe(
      "https://shardstash.web.app/t/abc123?utm_source=share&utm_medium=trade_list&utm_campaign=trade_list",
    );
  });

  it("formats unknown catalog cards and duplicate sku rows", () => {
    collectiblesState.skus = [
      { skuId: "dup-sku", cardId: "PIN-ODD", finish: null },
      { skuId: "dup-sku", cardId: "PIN-ODD", finish: null },
      { skuId: "no-card", cardId: "missing", finish: "DUN" },
    ];
    collectiblesState.cardById = {
      "PIN-ODD": {
        id: "PIN-ODD",
        category: "other",
        collectibleType: "pin",
        displayName: "Odd Card",
        storyTitle: "Pins",
        detail: "Standard Variant",
      },
    };

    const { tree } = buildIsoUftPostTree([{ skuId: "dup-sku", quantity: 2 }]);
    expect(formatIsoUftPost(tree)).toMatch(/Odd Card/);
  });

  it("uses fallback shorthand prefixes when the story code is missing or unknown", () => {
    collectiblesState.skus = [
      { skuId: "owned-x", cardId: "c-x-1", finish: "FOIL" },
      { skuId: "iso-x", cardId: "c-x-2", finish: "FOIL" },
      { skuId: "iso-y", cardId: "c-y-1", finish: "FOIL" },
    ];
    collectiblesState.cardById = {
      "c-x-1": { category: "story", number: 1, story: "XYZ", storyTitle: "Mystery" },
      "c-x-2": {
        category: "nonsense",
        number: 2,
        story: "",
        variantName: "Glow",
        storyTitle: "Mystery",
      },
      "c-y-1": { category: "story", number: 3, storyTitle: "Mystery" },
    };

    const { tree } = buildIsoUftPostTree([{ skuId: "owned-x", quantity: 1 }], {
      format: "shorthand",
    });
    const text = formatIsoUftPost(tree);
    expect(text).toMatch(/X2N-Glow|\?3|X/);
  });

  it("maps story codes to shorthand prefixes", () => {
    expect(SHORTHAND_STORY_PREFIX).toEqual({ ELS: "E", LOP: "L", CHM: "C" });
  });

  it("formats shorthand for stories, heralds, nonsense variants, and pins", () => {
    collectiblesState.skus = [
      { skuId: "owned-els", cardId: "c-els-1", finish: "FOIL" },
      { skuId: "iso-els", cardId: "c-els-40", finish: "FOIL" },
      { skuId: "uft-herald", cardId: "c-hld-2", finish: "FOIL" },
      { skuId: "uft-ns", cardId: "c-ns-24", finish: "DUN" },
      { skuId: "uft-pin", cardId: "PIN-CF-01", finish: null },
    ];
    collectiblesState.cardById = {
      "c-els-1": { category: "story", number: 1, story: "ELS", storyTitle: "Elsecaller" },
      "c-els-40": { category: "story", number: 40, story: "ELS", storyTitle: "Elsecaller" },
      "c-hld-2": {
        category: "herald",
        number: 2,
        displayName: "Jezrien",
        storyTitle: "Heraldic Order",
      },
      "c-ns-24": {
        category: "nonsense",
        number: 24,
        story: "CHM",
        detail: "variant: Dance",
        storyTitle: "Chasm",
      },
      "PIN-CF-01": {
        category: "pin",
        collectibleType: "pin",
        displayName: "Kaladin",
        number: 1,
        storyTitle: "Pins",
      },
    };

    const { tree } = buildIsoUftPostTree(
      [
        { skuId: "owned-els", quantity: 1 },
        { skuId: "uft-herald", quantity: 2 },
        { skuId: "uft-ns", quantity: 2 },
        { skuId: "uft-pin", quantity: 2 },
      ],
      { format: "shorthand" },
    );
    const text = formatIsoUftPost(tree);

    expect(text).toMatch(/Elsecaller Foils: E40/);
    expect(text).toMatch(/Heraldic Order Heralds: H2/);
    expect(text).toMatch(/Chasm Nonsense: C24N-Dance/);
    expect(text).toMatch(/Pins Pins: Kaladin|Kaladin/);
  });

  it("uses per-lane matchKeep for UFT instead of hard-coded > 1", () => {
    collectiblesState.skus = [
      { skuId: "foil-a", cardId: "c-foil-a", finish: "FOIL" },
      { skuId: "dun-a", cardId: "c-dun-a", finish: "DUN" },
    ];
    collectiblesState.cardById = {
      "c-foil-a": { category: "story", number: 1, storyTitle: "Alpha" },
      "c-dun-a": { category: "story", number: 2, storyTitle: "Alpha" },
    };

    const keepTwo = { dun: 1, foil: 2, pins: 1 };
    const { tree } = buildIsoUftPostTree(
      [
        { skuId: "foil-a", quantity: 2 },
        { skuId: "dun-a", quantity: 2 },
      ],
      { matchKeep: keepTwo },
    );

    const uftSectionIds = tree[1].children.map((section) => section.id);
    expect(uftSectionIds).toContain("uft:story-dun");
    expect(uftSectionIds).not.toContain("uft:story-foils");
  });

  it("formats Discord markdown with heading, bold mode labels, bullets, and masked footer link", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-19T12:00:00Z"));

    const { tree } = buildIsoUftPostTree(entries);
    const text = formatIsoUftPost(tree, new Set(), {
      outputFormat: "discord",
      footerUrl: buildShareUrl({ shareId: "abc123" }),
    });

    expect(text).toMatch(/^## My ShardStash trade list/);
    expect(text).toContain("**ISO** (looking for)");
    expect(text).toContain("**UFT** (up for trade)");
    expect(text).toContain("- Alpha Foils: 9");
    expect(text).toContain("-# Updated Nov 19, 2026 · [ShardStash]");
    expect(text).toContain("/t/abc123");
    expect(text).not.toContain("Trade with me on ShardStash:");

    vi.useRealTimers();
  });

  it("keeps plain-text output unchanged when outputFormat is omitted", () => {
    const { tree } = buildIsoUftPostTree(entries);
    const text = formatIsoUftPost(tree);

    expect(text).toContain("ISO:");
    expect(text).toContain("UFT:");
    expect(text).not.toContain("## ");
    expect(text).not.toContain("**ISO**");
  });

  it("splits Discord posts at bullet boundaries under the character limit", () => {
    const bullets = [];
    for (let i = 0; i < 120; i += 1) {
      bullets.push({
        kind: "bullet",
        modeId: i % 2 === 0 ? "iso" : "uft",
        text: `- Story Foils: Alpha ${i}, ${i + 1}, ${i + 2}`,
      });
    }

    const segments = [
      { kind: "heading", text: `## ${DEFAULT_DISCORD_HEADING}` },
      { kind: "modeHeader", modeId: "iso", text: "**ISO** (looking for)" },
      ...bullets.filter((bullet) => bullet.modeId === "iso"),
      { kind: "spacer" },
      { kind: "modeHeader", modeId: "uft", text: "**UFT** (up for trade)" },
      ...bullets.filter((bullet) => bullet.modeId === "uft"),
      {
        kind: "footer",
        text: "-# Updated Nov 19, 2026 · [ShardStash](https://shardstash.web.app/getting-started)",
      },
    ];

    const { chunks, exceedsLimit } = splitDiscordPostSegments(segments, {
      limit: DISCORD_MESSAGE_CHAR_LIMIT,
    });

    expect(exceedsLimit).toBe(true);
    expect(chunks.length).toBeGreaterThan(1);
    for (const chunk of chunks) {
      expect(chunk.length).toBeLessThanOrEqual(DISCORD_MESSAGE_CHAR_LIMIT);
    }
    expect(chunks[0]).toMatch(/\(1\/\d+\)/);
    expect(chunks.at(-1)).toContain("[ShardStash]");
  });

  it("formatIsoUftPostWithDiscordChunks returns a single chunk when under the limit", () => {
    const { chunks, exceedsLimit } = formatIsoUftPostWithDiscordChunks(
      buildIsoUftPostTree(entries).tree,
    );
    expect(exceedsLimit).toBe(false);
    expect(chunks).toHaveLength(1);
  });

  it("escapes Discord markdown special characters in catalog lines only", () => {
    expect(escapeDiscordMarkdownContent("pins *bold* _x_ ~y~ `z` | #>[\\]")).toBe(
      "pins \\*bold\\* \\_x\\_ \\~y\\~ \\`z\\` \\| \\#\\>\\[\\\\\\]",
    );

    collectiblesState.skus = [{ skuId: "uft-ns", cardId: "c-uft-ns", finish: "FOIL" }];
    collectiblesState.cardById = {
      "c-uft-ns": {
        category: "nonsense",
        number: 1,
        detail: "variant: *Star*",
        storyTitle: "Zeta",
      },
    };

    const owned = [{ skuId: "owned-sf", quantity: 1 }];
    collectiblesState.skus.unshift({ skuId: "owned-sf", cardId: "c-owned", finish: "FOIL" });
    collectiblesState.cardById["c-owned"] = {
      category: "story",
      number: 1,
      storyTitle: "Alpha",
    };

    const { tree } = buildIsoUftPostTree([...owned, { skuId: "uft-ns", quantity: 2 }]);
    const discordText = formatIsoUftPost(tree, new Set(), { outputFormat: "discord" });
    const plainText = formatIsoUftPost(tree, new Set(), { outputFormat: "plain" });

    expect(discordText).toContain("\\*Star\\*");
    expect(plainText).toContain("*Star*");
    expect(plainText).not.toContain("\\*Star\\*");
  });

  it("keeps an oversized single bullet intact with heading, labels, and footer", () => {
    const payload = "x".repeat(2400);
    const bulletText = `- Alpha Foils: ${payload}`;
    const segments = [
      { kind: "heading", text: `## ${DEFAULT_DISCORD_HEADING}` },
      { kind: "modeHeader", modeId: "iso", text: "**ISO** (looking for)" },
      { kind: "bullet", modeId: "iso", text: bulletText },
      {
        kind: "footer",
        text: "-# [ShardStash](https://shardstash.web.app)",
      },
    ];

    const { chunks, hasOversizedChunk } = splitDiscordPostSegments(segments, { limit: 2000 });
    expect(chunks).toHaveLength(1);
    expect(hasOversizedChunk).toBe(true);
    expect(chunks[0]).toMatch(/^## /);
    expect(chunks[0]).toContain("**ISO** (looking for)");
    expect(chunks[0]).toContain(payload);
    expect(chunks[0]).toContain("[ShardStash]");
    expect(chunks[0].length).toBeGreaterThan(2000);
  });

  it("preserves one short bullet with wrappers when the combined chunk exceeds the limit", () => {
    const segments = [
      { kind: "heading", text: `## ${DEFAULT_DISCORD_HEADING}` },
      { kind: "modeHeader", modeId: "iso", text: "**ISO** (looking for)" },
      { kind: "bullet", modeId: "iso", text: "- Alpha Foils: 9" },
      {
        kind: "footer",
        text: `-# Updated · [ShardStash](${"https://shardstash.web.app/".repeat(80)})`,
      },
    ];

    const { chunks, hasOversizedChunk } = splitDiscordPostSegments(segments, { limit: 120 });
    expect(chunks).toHaveLength(1);
    expect(hasOversizedChunk).toBe(true);
    expect(chunks[0]).toContain("- Alpha Foils: 9");
    expect(chunks[0]).toContain("**ISO**");
    expect(chunks[0]).toContain("[ShardStash]");
  });

  it("returns a single chunk for over-limit posts with no bullet lines", () => {
    const body = `## ${DEFAULT_DISCORD_HEADING}\n\n**ISO** (looking for)\nNone needed yet.`;
    const { chunks, hasOversizedChunk } = splitDiscordIsoUftPost(body, { limit: 20 });
    expect(chunks).toHaveLength(1);
    expect(chunks[0]).toBe(body);
    expect(hasOversizedChunk).toBe(true);

    const longHeading = `## ${"title ".repeat(400)}`;
    const { chunks: segmentChunks } = splitDiscordPostSegments(
      [
        { kind: "heading", text: longHeading },
        { kind: "modeHeader", modeId: "iso", text: "**ISO** (looking for)" },
      ],
      { limit: 50 },
    );
    expect(segmentChunks).toHaveLength(1);
    expect(segmentChunks[0]).toContain(longHeading);
  });

  it("puts the footer only on the last split part", () => {
    const bullets = Array.from({ length: 40 }, (_, i) => ({
      kind: "bullet",
      modeId: "iso",
      text: `- Alpha Foils: ${i}, ${i + 1}, ${i + 2}`,
    }));

    const { chunks } = splitDiscordPostSegments(
      [
        { kind: "heading", text: `## ${DEFAULT_DISCORD_HEADING}` },
        { kind: "modeHeader", modeId: "iso", text: "**ISO** (looking for)" },
        ...bullets,
        { kind: "footer", text: "-# [ShardStash](https://example.test)" },
      ],
      { limit: 400 },
    );

    expect(chunks.length).toBeGreaterThan(1);
    for (let i = 0; i < chunks.length - 1; i += 1) {
      expect(chunks[i]).not.toContain("[ShardStash]");
    }
    expect(chunks.at(-1)).toContain("[ShardStash]");
  });

  it("splitDiscordIsoUftPost honors item boundaries from rendered markdown", () => {
    const longBody = [
      "## My ShardStash trade list",
      "",
      "**ISO** (looking for)",
      ...Array.from({ length: 80 }, (_, i) => `- Alpha Foils: ${i}, ${i + 1}, ${i + 2}`),
    ].join("\n");

    const { chunks, exceedsLimit } = splitDiscordIsoUftPost(longBody, { limit: 500 });
    expect(exceedsLimit).toBe(true);
    expect(chunks.length).toBeGreaterThan(1);
    for (const chunk of chunks) {
      expect(chunk.length).toBeLessThanOrEqual(500);
      expect(chunk).toMatch(/^## /);
    }
  });

  it("buildIsoUftSkuLists returns ISO sku ids and UFT quantity extras", () => {
    collectiblesState.skus = [
      { skuId: "owned-story-foil", cardId: "c-owned-sf", finish: "FOIL" },
      { skuId: "iso-story-foil", cardId: "c-iso-sf", finish: "FOIL" },
      { skuId: "uft-story-foil", cardId: "c-uft-sf", finish: "FOIL" },
    ];
    collectiblesState.cardById = {
      "c-owned-sf": { category: "story", number: 8, storyTitle: "Alpha" },
      "c-iso-sf": { category: "story", number: 9, storyTitle: "Alpha" },
      "c-uft-sf": { category: "story", number: 10, storyTitle: "Zeta" },
    };

    const { iso, uft } = buildIsoUftSkuLists([
      { skuId: "owned-story-foil", quantity: 1 },
      { skuId: "uft-story-foil", quantity: 3 },
    ]);

    expect(iso).toContain("ISO-STORY-FOIL");
    expect(uft).toEqual([{ skuId: "UFT-STORY-FOIL", quantity: 2 }]);
  });

  it("buildMatchesEmptyActionCandidates lists unflagged spares and ISO gaps", () => {
    const { uftCandidates, isoCandidates } = buildMatchesEmptyActionCandidates(
      [
        { skuId: "uft-story-foil", quantity: 3 },
        { skuId: "owned-story-foil", quantity: 1 },
      ],
      { matchKeep: { dun: 1, foil: 1, pins: 1 } },
    );

    expect(uftCandidates).toEqual([
      expect.objectContaining({ skuId: "UFT-STORY-FOIL", owned: 3, extras: 2 }),
    ]);
    expect(isoCandidates.map((row) => row.skuId)).toContain("ISO-STORY-FOIL");
  });

  it("buildMatchesEmptyActionCandidates matches main spare math when tradeQuantity is unset", () => {
    collectiblesState.skus = [
      { skuId: "LT24-NS-ELS-24-DUN-DANCE", cardId: "dance-card", finish: "DUN" },
      { skuId: "uft-single", cardId: "uft-single-card", finish: "DUN" },
    ];
    collectiblesState.cardById = {
      "dance-card": { category: "story", number: 1, storyTitle: "Dance" },
      "uft-single-card": { category: "story", number: 2, storyTitle: "Spare" },
    };

    const danceOnly = buildMatchesEmptyActionCandidates(
      [
        {
          id: "a",
          skuId: "LT24-NS-ELS-24-DUN-DANCE",
          quantity: 1,
          tradeFlag: "uft",
        },
      ],
      { matchKeep: { dun: 1, foil: 1, pins: 1 } },
    );
    expect(danceOnly.uftCandidates).toEqual([]);

    const spareRow = buildMatchesEmptyActionCandidates(
      [
        {
          id: "b",
          skuId: "uft-single",
          quantity: 2,
          tradeFlag: "uft",
        },
      ],
      { matchKeep: { dun: 1.5, foil: 1, pins: 1 } },
    );
    expect(spareRow.uftCandidates).toEqual([
      expect.objectContaining({ skuId: "UFT-SINGLE", owned: 2, extras: 0.5 }),
    ]);
  });

  it("buildMatchesEmptyActionCandidates keeps flagged rows visible for toggling off", () => {
    const { uftCandidates, isoCandidates } = buildMatchesEmptyActionCandidates(
      [
        { skuId: "uft-story-foil", quantity: 3, tradeFlag: "uft" },
        { skuId: "iso-story-foil", quantity: 0, tradeFlag: "iso" },
        { skuId: "owned-story-foil", quantity: 1 },
      ],
      { matchKeep: { dun: 1, foil: 1, pins: 1 } },
    );

    expect(uftCandidates.map((row) => row.skuId)).toContain("UFT-STORY-FOIL");
    expect(isoCandidates.map((row) => row.skuId)).toContain("ISO-STORY-FOIL");
  });

  it("buildMatchesEmptyActionCandidates respects the limit option", () => {
    collectiblesState.skus = [
      { skuId: "uft-a", cardId: "c-a", finish: "FOIL" },
      { skuId: "uft-b", cardId: "c-b", finish: "FOIL" },
    ];
    collectiblesState.cardById = {
      "c-a": { category: "story", number: 1, storyTitle: "Alpha" },
      "c-b": { category: "story", number: 2, storyTitle: "Alpha" },
    };

    const { uftCandidates } = buildMatchesEmptyActionCandidates(
      [
        { skuId: "uft-a", quantity: 3 },
        { skuId: "uft-b", quantity: 4 },
      ],
      { matchKeep: { dun: 1, foil: 1, pins: 1 }, limit: 1 },
    );

    expect(uftCandidates).toHaveLength(1);
  });

  it("buildIsoUftSkuLists and post tree honor explicit tradeQuantity values", () => {
    collectiblesState.skus = [
      { skuId: "LT24-ELS-01-DUN", cardId: "c-explicit", finish: "DUN" },
      { skuId: "LT24-ELS-02-DUN", cardId: "c-zero", finish: "DUN" },
    ];
    collectiblesState.cardById = {
      "c-explicit": { category: "story", number: 1, storyTitle: "Alpha" },
      "c-zero": { category: "story", number: 2, storyTitle: "Alpha" },
    };

    const explicitEntries = [
      { id: "doc-1", skuId: "LT24-ELS-01-DUN", quantity: 4, tradeQuantity: 2 },
      { id: "doc-2", skuId: "LT24-ELS-02-DUN", quantity: 3, tradeQuantity: 0 },
    ];

    const { uft } = buildIsoUftSkuLists(explicitEntries);
    expect(uft).toEqual([{ skuId: "LT24-ELS-01-DUN", quantity: 2 }]);

    const { tree } = buildIsoUftPostTree(explicitEntries, { format: "classic" });
    const uftStoryDun = tree
      .find((node) => node.id === "uft")
      ?.children?.find((child) => child.id === "uft:story-dun");
    const alphaLine = uftStoryDun?.children?.find((child) => child.label === "Alpha")?.line ?? "";
    expect(alphaLine).toContain("(×2)");

    const { uftCandidates } = buildMatchesEmptyActionCandidates(explicitEntries);
    expect(uftCandidates.map((row) => row.skuId)).toEqual(["LT24-ELS-01-DUN"]);
    expect(uftCandidates[0].extras).toBe(2);
  });
});
