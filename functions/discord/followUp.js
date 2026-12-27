"use strict";

const { DISCORD_EPHEMERAL_FLAG } = require("./responses");

function webhookBaseUrl(applicationId, interactionToken) {
  return `https://discord.com/api/v10/webhooks/${applicationId}/${interactionToken}`;
}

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
  const url = webhookBaseUrl(applicationId, interactionToken);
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
  }
}

/**
 * After a deferred (type 5) interaction ack, publish the first chunk via @original and
 * any remaining chunks as webhook follow-ups — all before the HTTP handler returns.
 */
async function sendDeferredEphemeralChunks({
  applicationId,
  interactionToken,
  chunks,
  fetchImpl = globalThis.fetch,
}) {
  if (!applicationId || !interactionToken || !Array.isArray(chunks) || chunks.length === 0) {
    return;
  }
  const base = webhookBaseUrl(applicationId, interactionToken);
  const firstBody = {
    content: chunks[0],
    flags: DISCORD_EPHEMERAL_FLAG,
  };
  const editResponse = await fetchImpl(`${base}/messages/@original`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(firstBody),
  });
  if (!editResponse.ok) {
    const text = await editResponse.text();
    throw new Error(`Discord deferred edit failed (${editResponse.status}): ${text}`);
  }
  if (chunks.length > 1) {
    await sendFollowUpMessages({
      applicationId,
      interactionToken,
      chunks: chunks.slice(1),
      ephemeral: true,
      fetchImpl,
    });
  }
}

module.exports = {
  sendFollowUpMessages,
  sendDeferredEphemeralChunks,
  webhookBaseUrl,
};
