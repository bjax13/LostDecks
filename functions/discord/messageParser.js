"use strict";

const {
  getCollectibleRecord,
  getSkuRecord,
  getSkuIdsForCollectible,
  pinSeriesOptions,
  toSkuId,
} = require("./collectibles");

const DUPLICATE_PIN_NAMES = new Set(["Tress", "Yumi", "Cosmere", "Doom Slug", "Bridge Four"]);

const ISO_HEADER = /^\s*(?:iso|lf|looking\s*for|want|need)\b.*:?\s*$/i;
const UFT_HEADER = /^\s*(?:uft|ft|for\s*trade|have|extras?|dupes?)\b.*:?\s*$/i;

const STORY_SHORTHAND = /^([ELC])(\d{1,2})$/i;
const HERALD_SHORTHAND = /^H(\d)$/i;
const NONSENSE_SHORTHAND = /^([ELC])(\d{1,2})N([A-Za-z0-9-]*)$/i;
const SKU_PATTERN =
  /^(?:LT[0-9]{2}-(?:ELS|LOP|CHM|HLD)-[0-9]{2}-(?:DUN|FOIL)|LT[0-9]{2}-NS-(?:ELS|LOP|CHM)-[0-9]{2}-(?:DUN|FOIL)(?:-[A-Z]+)?|PIN-[A-Z0-9]{2,6}-[0-9]{2,3})$/i;

const STORY_CODE_BY_PREFIX = { E: "ELS", L: "LOP", C: "CHM" };

function normalizeLine(line) {
  return typeof line === "string" ? line.trim() : "";
}

function detectFinishCue(text) {
  const lower = text.toLowerCase();
  const hasFoil = /\bfoils?\b/.test(lower);
  const hasDun = /\b(?:dun|dull)\b/.test(lower);
  if (hasFoil && !hasDun) {
    return "FOIL";
  }
  if (hasDun && !hasFoil) {
    return "DUN";
  }
  return null;
}

function normalizeToken(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

function pinsByName() {
  if (!pinsByName._cache) {
    const byName = new Map();
    for (const pin of require("../data/pins-catalog.json").pins) {
      const name = pin.name;
      if (!byName.has(name)) {
        byName.set(name, []);
      }
      byName.get(name).push(pin);
    }
    pinsByName._cache = byName;
  }
  return pinsByName._cache;
}

function seriesCueMatchesPinToken(seriesOrCatalogValue, pinToken) {
  if (!pinToken || !DUPLICATE_PIN_NAMES.has(pinToken)) {
    return false;
  }
  return normalizeToken(seriesOrCatalogValue) === normalizeToken(pinToken);
}

function seriesCueInText(text, pin, pinToken = "") {
  const series = pin.series || "";
  const catalog = pin.catalog || "";
  const hay = normalizeToken(text);
  if (series && hay.includes(normalizeToken(series))) {
    if (!seriesCueMatchesPinToken(series, pinToken)) {
      return true;
    }
  }
  if (catalog && hay.includes(normalizeToken(catalog))) {
    return true;
  }
  if (pin.sourceName && hay.includes(normalizeToken(pin.sourceName))) {
    return true;
  }
  return false;
}

function resolvePinFromToken(token, contextLine) {
  if (SKU_PATTERN.test(token)) {
    const sku = getSkuRecord(token.toUpperCase());
    if (sku?.card) {
      return { skuIds: [sku.skuId], ambiguous: null };
    }
  }

  const byName = pinsByName();
  const exact = byName.get(token);
  if (exact?.length === 1) {
    return { skuIds: getSkuIdsForCollectible(exact[0].id), ambiguous: null };
  }
  if (exact?.length > 1) {
    const filtered = exact.filter((pin) => seriesCueInText(contextLine, pin, token));
    if (filtered.length === 1) {
      return { skuIds: getSkuIdsForCollectible(filtered[0].id), ambiguous: null };
    }
    if (DUPLICATE_PIN_NAMES.has(token)) {
      return {
        skuIds: [],
        ambiguous: {
          name: token,
          options: exact.map((p) => `${p.series || p.catalog || "Unknown"} (${p.id})`),
        },
      };
    }
    return {
      skuIds: [],
      ambiguous: { name: token, options: exact.map((p) => p.series || p.id) },
    };
  }

  const normalized = normalizeToken(token);
  if (!normalized) {
    return { skuIds: [], ambiguous: null };
  }

  const matches = [];
  for (const [name, pins] of byName.entries()) {
    if (normalizeToken(name) === normalized) {
      matches.push(...pins);
    }
  }
  if (matches.length === 1) {
    return { skuIds: getSkuIdsForCollectible(matches[0].id), ambiguous: null };
  }
  if (matches.length > 1) {
    const filtered = matches.filter((pin) => seriesCueInText(contextLine, pin, token));
    if (filtered.length === 1) {
      return { skuIds: getSkuIdsForCollectible(filtered[0].id), ambiguous: null };
    }
    if (DUPLICATE_PIN_NAMES.has(matches[0].name)) {
      return {
        skuIds: [],
        ambiguous: {
          name: matches[0].name,
          options: matches.map((p) => p.series || p.id),
        },
      };
    }
  }
  return { skuIds: [], ambiguous: null };
}

function resolveStoryShorthand(prefix, number, finish, lineContext) {
  const story = STORY_CODE_BY_PREFIX[prefix.toUpperCase()];
  if (!story) {
    return [];
  }
  const num = Number(number);
  const cardId = `LT24-${story}-${String(num).padStart(2, "0")}`;
  const card = getCollectibleRecord(cardId);
  if (!card) {
    return [];
  }
  const finishCue = finish || detectFinishCue(lineContext);
  const finishes = finishCue ? [finishCue] : ["FOIL", "DUN"];
  const skuIds = [];
  for (const f of finishes) {
    const sku = toSkuId(cardId, f);
    if (sku) {
      skuIds.push(sku.toUpperCase());
    }
  }
  return skuIds;
}

function resolveHeraldShorthand(number, finish, lineContext) {
  const num = Number(number);
  const cardId = `LT24-HLD-${String(num).padStart(2, "0")}`;
  const card = getCollectibleRecord(cardId);
  if (!card) {
    return [];
  }
  const finishCue = finish || detectFinishCue(lineContext);
  const finishes = finishCue ? [finishCue] : ["FOIL", "DUN"];
  return finishes
    .map((f) => toSkuId(cardId, f))
    .filter(Boolean)
    .map((id) => id.toUpperCase());
}

function resolveNonsenseShorthand(prefix, number, variantSuffix, finish, lineContext) {
  const story = STORY_CODE_BY_PREFIX[prefix.toUpperCase()];
  if (!story) {
    return [];
  }
  const baseNumber = Number(number);
  let cardId = `LT24-NS-${story}-${String(baseNumber).padStart(2, "0")}`;
  if (variantSuffix) {
    const variant = variantSuffix.replace(/^-/, "").toUpperCase();
    if (variant) {
      cardId = `${cardId}-${variant}`;
    }
  }
  const card = getCollectibleRecord(cardId);
  if (!card) {
    return [];
  }
  const finishCue = finish || detectFinishCue(lineContext);
  const finishes = finishCue ? [finishCue] : ["FOIL", "DUN"];
  return finishes
    .map((f) => toSkuId(cardId, f))
    .filter(Boolean)
    .map((id) => id.toUpperCase());
}

function tokenizeTradeLine(line) {
  return line
    .replace(/[•·]/g, ",")
    .split(/[,;|]/)
    .map((part) => part.trim())
    .filter(Boolean);
}

function parseToken(token, { line, sectionFinish }) {
  const upper = token.toUpperCase();
  if (SKU_PATTERN.test(upper)) {
    return { skuIds: [upper], ambiguous: null, note: null };
  }

  let m = STORY_SHORTHAND.exec(token);
  if (m) {
    const skuIds = resolveStoryShorthand(m[1], m[2], sectionFinish, line);
    const note = sectionFinish ? null : skuIds.length > 1 ? "finish ambiguous" : null;
    return { skuIds, ambiguous: null, note };
  }

  m = HERALD_SHORTHAND.exec(token);
  if (m) {
    const skuIds = resolveHeraldShorthand(m[1], sectionFinish, line);
    const note = sectionFinish ? null : skuIds.length > 1 ? "finish ambiguous" : null;
    return { skuIds, ambiguous: null, note };
  }

  m = NONSENSE_SHORTHAND.exec(token);
  if (m) {
    const skuIds = resolveNonsenseShorthand(m[1], m[2], m[3], sectionFinish, line);
    const note = sectionFinish ? null : skuIds.length > 1 ? "finish ambiguous" : null;
    return { skuIds, ambiguous: null, note };
  }

  const pin = resolvePinFromToken(token, line);
  return { skuIds: pin.skuIds, ambiguous: pin.ambiguous, note: null };
}

/**
 * @returns {{ iso: string[], uft: string[], ambiguous: object[], unmatched: string[], notes: string[] }}
 */
function parseTradeMessageContent(content) {
  const iso = new Set();
  const uft = new Set();
  const ambiguous = [];
  const unmatched = [];
  const notes = [];

  const lines = String(content || "")
    .split(/\r?\n/)
    .map(normalizeLine)
    .filter((line) => line.length > 0 && !line.startsWith("http"));

  let mode = null;
  let sectionFinish = null;
  let sawHeader = false;

  const ingestLine = (line, activeMode) => {
    const finish = detectFinishCue(line);
    const lineFinish = finish || sectionFinish;
    const tokens = tokenizeTradeLine(line.replace(/^\s*[-*]\s*/, ""));
    for (const token of tokens) {
      if (ISO_HEADER.test(token) || UFT_HEADER.test(token)) {
        continue;
      }
      const parsed = parseToken(token, { line, sectionFinish: lineFinish });
      if (parsed.ambiguous) {
        ambiguous.push(parsed.ambiguous);
        continue;
      }
      if (parsed.note) {
        notes.push(`${token}: ${parsed.note}`);
      }
      if (!parsed.skuIds.length) {
        unmatched.push(line);
        continue;
      }
      const target = activeMode === "uft" ? uft : iso;
      if (!activeMode) {
        for (const id of parsed.skuIds) {
          iso.add(id);
          uft.add(id);
        }
      } else {
        for (const id of parsed.skuIds) {
          target.add(id);
        }
      }
    }
  };

  for (const line of lines) {
    if (ISO_HEADER.test(line)) {
      mode = "iso";
      sectionFinish = detectFinishCue(line);
      sawHeader = true;
      continue;
    }
    if (UFT_HEADER.test(line)) {
      mode = "uft";
      sectionFinish = detectFinishCue(line);
      sawHeader = true;
      continue;
    }
    ingestLine(line, sawHeader ? mode : null);
  }

  return {
    iso: [...iso],
    uft: [...uft],
    ambiguous,
    unmatched: unmatched.slice(0, 5),
    notes,
  };
}

function pinSeriesFilterIds(seriesName) {
  const normalized = normalizeToken(seriesName);
  const pins = require("../data/pins-catalog.json").pins.filter(
    (pin) => normalizeToken(pin.series || "") === normalized,
  );
  return new Set(pins.flatMap((pin) => getSkuIdsForCollectible(pin.id)));
}

function availablePinSeriesLabels() {
  return pinSeriesOptions.map((opt) => opt.title);
}

module.exports = {
  DUPLICATE_PIN_NAMES,
  parseTradeMessageContent,
  parseToken,
  pinSeriesFilterIds,
  availablePinSeriesLabels,
  detectFinishCue,
  __test: {
    tokenizeTradeLine,
    resolvePinFromToken,
  },
};
