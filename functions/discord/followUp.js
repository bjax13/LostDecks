"use strict";

const { DISCORD_EPHEMERAL_FLAG } = require("./responses");

async function sendFollowUpMessages({
  applicationId,
  interactionToken,
  chunks,
  ephemeral = true,
  fetchImpl = globalThis.fetch,
}) {
  if (!applicationId || !interactionToken || !Array.isArray(chunks) || chunks.length === 0) {
    return;
  }
  const url = `https://discord.com/api/v10/webhooks/${applicationId}/${interactionToken}`;
  for (let index = 0; index < chunks.length; index += 1) {
    const body = {
      content: chunks[index],
    };
    if (ephemeral) {
      body.flags = DISCORD_EPHEMERAL_FLAG;
    }
    const response = await fetchImpl(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Discord follow-up failed (${response.status}): ${text}`);
    }
    if (index === 0) {
      // Subsequent messages use the same webhook URL without @original
    }
  }
}

module.exports = {
  sendFollowUpMessages,
};
