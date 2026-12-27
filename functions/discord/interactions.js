"use strict";

const { logger } = require("firebase-functions");
const { onRequest } = require("firebase-functions/v2/https");
const { defineSecret } = require("firebase-functions/params");
const { verifyDiscordRequestSignature } = require("./verifySignature");
const { routeInteraction } = require("./handlers");
const { sendFollowUpMessages } = require("./followUp");

const DISCORD_PUBLIC_KEY = defineSecret("DISCORD_PUBLIC_KEY");

const INTERACTION_PING = 1;
const INTERACTION_APPLICATION_COMMAND = 2;

function readRawBody(req) {
  if (Buffer.isBuffer(req.rawBody)) {
    return req.rawBody;
  }
  if (typeof req.body === "string") {
    return Buffer.from(req.body, "utf8");
  }
  if (req.body && typeof req.body === "object") {
    return Buffer.from(JSON.stringify(req.body), "utf8");
  }
  return Buffer.alloc(0);
}

async function handleDiscordInteraction(req, res, publicKeyHex) {
  const signature = req.get("X-Signature-Ed25519") || req.get("x-signature-ed25519");
  const timestamp = req.get("X-Signature-Timestamp") || req.get("x-signature-timestamp");
  const rawBody = readRawBody(req);

  if (!verifyDiscordRequestSignature({ timestamp, signature, rawBody, publicKeyHex })) {
    res.status(401).send("invalid request signature");
    return;
  }

  let interaction;
  try {
    interaction = JSON.parse(rawBody.toString("utf8"));
  } catch {
    res.status(400).send("invalid json");
    return;
  }

  if (interaction.type === INTERACTION_PING) {
    res.status(200).json({ type: INTERACTION_PING });
    return;
  }

  if (interaction.type !== INTERACTION_APPLICATION_COMMAND) {
    res.status(200).json({
      type: 4,
      data: { content: "Unsupported interaction type.", flags: 64 },
    });
    return;
  }

  try {
    const { initial, followUps } = await routeInteraction(interaction);
    res.status(200).json(initial);

    if (Array.isArray(followUps) && followUps.length > 0) {
      await sendFollowUpMessages({
        applicationId: interaction.application_id,
        interactionToken: interaction.token,
        chunks: followUps,
        ephemeral: true,
      });
    }
  } catch (err) {
    logger.error("Discord interaction failed", err);
    res.status(200).json({
      type: 4,
      data: {
        content: "Something went wrong on ShardStash. Try again in a moment.",
        flags: 64,
      },
    });
  }
}

const discordInteractions = onRequest(
  {
    secrets: [DISCORD_PUBLIC_KEY],
    minInstances: 0,
    maxInstances: 10,
    timeoutSeconds: 30,
  },
  (req, res) => {
    if (req.method !== "POST") {
      res.status(405).send("method not allowed");
      return;
    }
    handleDiscordInteraction(req, res, DISCORD_PUBLIC_KEY.value()).catch((err) => {
      logger.error("discordInteractions unhandled", err);
      if (!res.headersSent) {
        res.status(500).send("internal error");
      }
    });
  },
);

module.exports = {
  discordInteractions,
  __test: {
    handleDiscordInteraction,
    readRawBody,
    INTERACTION_PING,
    INTERACTION_APPLICATION_COMMAND,
  },
};
