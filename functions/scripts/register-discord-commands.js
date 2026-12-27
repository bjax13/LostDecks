#!/usr/bin/env node
"use strict";

const DISCORD_API = "https://discord.com/api/v10";

function requireEnv(name) {
  const value = process.env[name];
  if (!value || !String(value).trim()) {
    console.error(`Missing required environment variable: ${name}`);
    process.exit(1);
  }
  return String(value).trim();
}

function pinSeriesChoices() {
  const catalog = require("../data/pins-catalog.json");
  const series = catalog.meta?.series;
  if (!Array.isArray(series)) {
    return [];
  }
  return series.map((name) => ({
    name: name.slice(0, 100),
    value: name.slice(0, 100),
  }));
}

function buildCommands() {
  const seriesChoices = pinSeriesChoices();
  const filterOption = {
    name: "filter",
    description: "Limit to cards, pins, a pin series, or everything",
    type: 3,
    required: false,
    choices: [
      { name: "all", value: "all" },
      { name: "cards", value: "cards" },
      { name: "pins", value: "pins" },
      ...seriesChoices,
    ],
  };

  return [
    {
      name: "stash",
      description: "ShardStash trade lists and account linking",
      type: 1,
      integration_types: [0, 1],
      contexts: [0, 1, 2],
      options: [
        {
          name: "link",
          description: "Link your ShardStash account",
          type: 1,
        },
        {
          name: "share",
          description: "Refresh and share your public trade list",
          type: 1,
        },
        {
          name: "iso",
          description: "Post your ISO list (ephemeral)",
          type: 1,
          options: [filterOption],
        },
        {
          name: "uft",
          description: "Post your UFT list (ephemeral)",
          type: 1,
          options: [filterOption],
        },
      ],
    },
    {
      name: "Find matches in ShardStash",
      type: 3,
      integration_types: [0, 1],
      contexts: [0, 1, 2],
    },
  ];
}

async function main() {
  const appId = requireEnv("DISCORD_APP_ID");
  const botToken = requireEnv("DISCORD_BOT_TOKEN");
  const commands = buildCommands();

  const response = await fetch(`${DISCORD_API}/applications/${appId}/commands`, {
    method: "PUT",
    headers: {
      Authorization: `Bot ${botToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(commands),
  });

  const text = await response.text();
  if (!response.ok) {
    console.error(`Discord API error (${response.status}): ${text}`);
    process.exit(1);
  }

  const registered = JSON.parse(text);
  console.log(`Registered ${registered.length} global commands for application ${appId}.`);
  for (const cmd of registered) {
    console.log(`- ${cmd.name} (${cmd.id})`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
