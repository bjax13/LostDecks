"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  buildIsoUftPostTree,
  formatIsoUftPostWithDiscordChunks,
  splitDiscordPostSegments,
  DISCORD_MESSAGE_CHAR_LIMIT,
} = require("./isoUftPost");

test("splitDiscordPostSegments respects bullet boundaries under 2000 chars", () => {
  const tree = buildIsoUftPostTree(
    [
      {
        ownerUid: "u1",
        skuId: "LT24-ELS-01-FOIL",
        quantity: 2,
      },
    ],
    { format: "classic" },
  );

  const bullets = [];
  for (let i = 0; i < 80; i += 1) {
    bullets.push({
      kind: "bullet",
      modeId: "iso",
      text: `- Item ${i} ${"x".repeat(40)}`,
    });
  }
  const split = splitDiscordPostSegments(
    [
      { kind: "heading", text: "## Chunk test" },
      { kind: "modeHeader", modeId: "iso", text: "**ISO** (looking for)" },
      ...bullets,
    ],
    { limit: DISCORD_MESSAGE_CHAR_LIMIT, heading: "Chunk test" },
  );
  assert.ok(split.chunks.length > 1);
  for (const chunk of split.chunks) {
    assert.ok(chunk.length <= DISCORD_MESSAGE_CHAR_LIMIT);
  }

  const { text } = formatIsoUftPostWithDiscordChunks(tree.tree, new Set(), { heading: "Small" });
  assert.ok(text.includes("ISO"));
});
