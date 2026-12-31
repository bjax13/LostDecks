"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  DEFAULT_GEMINI_MODEL,
  MAX_EXTRACTION_ITEMS,
  MAX_STRING_LENGTH,
  normalizeExtractionItems,
  extractCollectiblesFromImages,
} = require("./geminiCollectionVision");

test("normalizeExtractionItems clamps confidence and uppercases printed id", () => {
  const items = normalizeExtractionItems({
    items: [
      {
        name: "Shredhead",
        printedId: "pin-cf-01",
        kind: "pin",
        confidence: 1.5,
      },
    ],
  });
  assert.equal(items[0].printedId, "PIN-CF-01");
  assert.equal(items[0].confidence, 1);
});

test("extractCollectiblesFromImages uses gemini-3.1-flash-lite by default", async () => {
  const previous = process.env.GEMINI_MODEL;
  delete process.env.GEMINI_MODEL;
  let capturedModel;
  const clientFactory = () => ({
    getGenerativeModel: (opts) => {
      capturedModel = opts.model;
      return {
        generateContent: async () => ({
          response: {
            text: () => JSON.stringify({ items: [] }),
          },
        }),
      };
    },
  });
  try {
    const result = await extractCollectiblesFromImages({ apiKey: "test-key", clientFactory }, [
      { mimeType: "image/jpeg", dataBase64: "abc" },
    ]);
    assert.equal(capturedModel, DEFAULT_GEMINI_MODEL);
    assert.equal(result.model, DEFAULT_GEMINI_MODEL);
    assert.equal(DEFAULT_GEMINI_MODEL, "gemini-3.1-flash-lite");
  } finally {
    if (previous === undefined) {
      delete process.env.GEMINI_MODEL;
    } else {
      process.env.GEMINI_MODEL = previous;
    }
  }
});

test("extractCollectiblesFromImages honors GEMINI_MODEL env override", async () => {
  const previous = process.env.GEMINI_MODEL;
  process.env.GEMINI_MODEL = "gemini-3.5-flash-lite";
  let capturedModel;
  const clientFactory = () => ({
    getGenerativeModel: (opts) => {
      capturedModel = opts.model;
      return {
        generateContent: async () => ({
          response: {
            text: () => JSON.stringify({ items: [] }),
          },
        }),
      };
    },
  });
  try {
    await extractCollectiblesFromImages({ apiKey: "test-key", clientFactory }, [
      { mimeType: "image/jpeg", dataBase64: "abc" },
    ]);
    assert.equal(capturedModel, "gemini-3.5-flash-lite");
  } finally {
    if (previous === undefined) {
      delete process.env.GEMINI_MODEL;
    } else {
      process.env.GEMINI_MODEL = previous;
    }
  }
});

test("normalizeExtractionItems caps item count and string lengths", () => {
  const longName = "x".repeat(MAX_STRING_LENGTH.name + 50);
  const items = Array.from({ length: MAX_EXTRACTION_ITEMS + 10 }, (_, index) => ({
    name: `${longName}-${index}`,
    kind: "card",
    confidence: 0.5,
  }));
  const normalized = normalizeExtractionItems({ items });
  assert.equal(normalized.length, MAX_EXTRACTION_ITEMS);
  assert.equal(normalized[0].name.length, MAX_STRING_LENGTH.name);
});
