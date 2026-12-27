"use strict";

const { normalizeMatchKeep } = require("../matches");

function matchKeepFromPreferences(preferences) {
  return normalizeMatchKeep(preferences?.matchKeep);
}

module.exports = {
  matchKeepFromPreferences,
};
