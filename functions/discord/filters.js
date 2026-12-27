"use strict";

const { getDefaultExcludedIds } = require("./isoUftPost");
const { availablePinSeriesLabels } = require("./messageParser");

function buildExcludedIdsForFilter(filterRaw) {
  const filter = typeof filterRaw === "string" ? filterRaw.trim().toLowerCase() : "all";
  const excluded = getDefaultExcludedIds();

  const sectionIds = [
    "iso:story-foils",
    "iso:story-dun",
    "iso:heralds-foil",
    "iso:heralds-dun",
    "iso:nonsense-dun",
    "iso:nonsense-foil",
    "iso:pins",
    "uft:story-foils",
    "uft:story-dun",
    "uft:heralds-foil",
    "uft:heralds-dun",
    "uft:nonsense-dun",
    "uft:nonsense-foil",
    "uft:pins",
  ];

  if (filter === "all" || filter === "") {
    return excluded;
  }

  if (filter === "pins") {
    for (const id of sectionIds) {
      if (!id.endsWith(":pins")) {
        excluded.add(id);
      }
    }
    return excluded;
  }

  if (filter === "cards") {
    excluded.add("iso:pins");
    excluded.add("uft:pins");
    return excluded;
  }

  const seriesList = availablePinSeriesLabels();
  const matchedSeries = seriesList.find(
    (series) => series.toLowerCase() === filter || series.toLowerCase().includes(filter),
  );
  if (matchedSeries) {
    for (const id of sectionIds) {
      if (!id.endsWith(":pins")) {
        excluded.add(id);
      }
    }
    excluded.__pinSeriesName = matchedSeries;
    return excluded;
  }

  return excluded;
}

function applyPinSeriesLeafExclusions(tree, excludedIds) {
  const seriesName = excludedIds.__pinSeriesName;
  if (!seriesName) {
    return;
  }
  for (const modeNode of tree) {
    for (const section of modeNode.children || []) {
      if (!section.id.endsWith(":pins")) {
        continue;
      }
      for (const leaf of section.children || []) {
        if (leaf.label !== seriesName) {
          excludedIds.add(leaf.id);
        }
      }
    }
  }
  delete excludedIds.__pinSeriesName;
}

module.exports = {
  buildExcludedIdsForFilter,
  applyPinSeriesLeafExclusions,
};
