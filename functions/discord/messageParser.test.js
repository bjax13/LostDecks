"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { DUPLICATE_PIN_NAMES, parseTradeMessageContent, parseToken } = require("./messageParser");

test("parseTradeMessageContent splits ISO and UFT sections from headers", () => {
  const content = ["ISO:", "E1, E2", "UFT:", "L3"].join("\n");
  const parsed = parseTradeMessageContent(content);
  assert.ok(parsed.iso.some((id) => id.includes("ELS-01")));
  assert.ok(parsed.iso.some((id) => id.includes("ELS-02")));
  assert.ok(parsed.uft.some((id) => id.includes("LOP-03")));
  assert.equal(
    parsed.uft.some((id) => id.includes("ELS-01")),
    false,
  );
});

test("headerless messages check both directions", () => {
  const parsed = parseTradeMessageContent("E10");
  assert.ok(parsed.iso.length > 0);
  assert.ok(parsed.uft.length > 0);
});

test("duplicate pin names require clarification without series cue", () => {
  const parsed = parseTradeMessageContent("ISO:\nTress");
  assert.equal(parsed.ambiguous.length, 1);
  assert.equal(parsed.ambiguous[0].name, "Tress");
  for (const name of DUPLICATE_PIN_NAMES) {
    assert.ok(DUPLICATE_PIN_NAMES.has(name));
  }
});

test("Cosmere in duplicate list is ambiguous when only the bare series name appears in text", () => {
  const parsed = parseTradeMessageContent("ISO\nTress, Yumi, Cosmere, Doom Slug, Bridge Four");
  const ambiguousNames = parsed.ambiguous.map((entry) => entry.name).sort();
  assert.deepEqual(ambiguousNames, ["Bridge Four", "Cosmere", "Doom Slug", "Tress", "Yumi"]);
});

test("story, herald, and nonsense shorthands resolve SKUs", () => {
  const story = parseToken("E5", { line: "E5 foil", sectionFinish: "FOIL" });
  assert.ok(story.skuIds[0].includes("ELS-05-FOIL"));

  const herald = parseToken("H3", { line: "H3", sectionFinish: null });
  assert.ok(herald.skuIds.length >= 1);

  const nonsense = parseToken("E24N-DANCE", { line: "dun", sectionFinish: "DUN" });
  assert.ok(nonsense.skuIds.some((id) => id.includes("NS-ELS-24") && id.includes("-DUN")));
});

test("foil and dun section cues narrow finishes", () => {
  const parsed = parseTradeMessageContent("ISO (dun):\nE1");
  assert.ok(parsed.iso.every((id) => id.endsWith("-DUN")));
});

test("exact SKU ids are accepted", () => {
  const parsed = parseTradeMessageContent("PIN-SHELF-01");
  assert.ok(parsed.iso.length + parsed.uft.length > 0);
});
