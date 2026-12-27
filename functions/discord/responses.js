"use strict";

const DISCORD_EPHEMERAL_FLAG = 1 << 6;
const CHANNEL_MESSAGE_WITH_SOURCE = 4;
const DEFERRED_CHANNEL_MESSAGE_WITH_SOURCE = 5;

const SITE_URL = "https://shardstash.web.app";

function interactionMessageResponse(content, { ephemeral = false, components = null } = {}) {
  const data = {
    content: typeof content === "string" ? content.slice(0, 2000) : "",
  };
  if (ephemeral) {
    data.flags = DISCORD_EPHEMERAL_FLAG;
  }
  if (components) {
    data.components = components;
  }
  return { type: CHANNEL_MESSAGE_WITH_SOURCE, data };
}

function interactionLinkButtonResponse({ content, label, url, ephemeral = true }) {
  const row = {
    type: 1,
    components: [
      {
        type: 2,
        style: 5,
        label: label.slice(0, 80),
        url,
      },
    ],
  };
  return interactionMessageResponse(content, { ephemeral, components: [row] });
}

function deferredEphemeral() {
  return {
    type: DEFERRED_CHANNEL_MESSAGE_WITH_SOURCE,
    data: { flags: DISCORD_EPHEMERAL_FLAG },
  };
}

function buildShareUrl(shareId, { campaign = "stash_share", medium = "app" } = {}) {
  const path = shareId ? `t/${encodeURIComponent(shareId)}` : "getting-started";
  const params = new URLSearchParams({
    utm_source: "discord",
    utm_medium: medium,
    utm_campaign: campaign,
  });
  return `${SITE_URL}/${path}?${params.toString()}`;
}

function collectionsPageButton(message) {
  return interactionLinkButtonResponse({
    content: message,
    label: "Open collections",
    url: `${SITE_URL}/collections?utm_source=discord&utm_medium=app&utm_campaign=stash_share_setup`,
    ephemeral: true,
  });
}

function notLinkedResponse() {
  return interactionMessageResponse(
    "Link your ShardStash account first with `/stash link`, then try again.",
    { ephemeral: true },
  );
}

module.exports = {
  DISCORD_EPHEMERAL_FLAG,
  CHANNEL_MESSAGE_WITH_SOURCE,
  DEFERRED_CHANNEL_MESSAGE_WITH_SOURCE,
  SITE_URL,
  interactionMessageResponse,
  interactionLinkButtonResponse,
  deferredEphemeral,
  buildShareUrl,
  collectionsPageButton,
  notLinkedResponse,
};
