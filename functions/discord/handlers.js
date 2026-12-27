"use strict";

const { getFirestore } = require("firebase-admin/firestore");
const { createDiscordLinkToken } = require("./linkFirestore");
const { parseTradeMessageContent } = require("./messageParser");
const {
  buildIsoUftPostTree,
  formatIsoUftPostWithDiscordChunks,
  DISCORD_MESSAGE_CHAR_LIMIT,
} = require("./isoUftPost");
const { applyPinSeriesLeafExclusions, buildExcludedIdsForFilter } = require("./filters");
const {
  interactionLinkButtonResponse,
  interactionMessageResponse,
  collectionsPageButton,
  notLinkedResponse,
  buildShareUrl,
  SITE_URL,
} = require("./responses");
const { loadLinkedUserContext, refreshUserShare, computeUserSkuSets } = require("./userContext");
const { getSkuRecord } = require("./collectibles");

const MAX_DISCORD_MESSAGES = 5;

function discordUserFromInteraction(interaction) {
  const memberUser = interaction.member?.user;
  const user = memberUser || interaction.user;
  return {
    id: user?.id || "",
    username: user?.username || user?.global_name || "",
  };
}

function subcommandName(interaction) {
  const options = interaction.data?.options;
  if (!Array.isArray(options) || options.length === 0) {
    return "";
  }
  return options[0].name || "";
}

function subcommandOption(interaction, name) {
  const options = interaction.data?.options;
  const sub = Array.isArray(options) ? options[0] : null;
  const opts = sub?.options;
  if (!Array.isArray(opts)) {
    return null;
  }
  const found = opts.find((opt) => opt.name === name);
  return found?.value ?? null;
}

async function handleStashLink(interaction) {
  const discordUser = discordUserFromInteraction(interaction);
  if (!discordUser.id) {
    return interactionMessageResponse("Could not read your Discord user id.", { ephemeral: true });
  }
  const db = getFirestore();
  const { token } = await createDiscordLinkToken(db, {
    discordUserId: discordUser.id,
    discordUsername: discordUser.username,
  });
  const url = `${SITE_URL}/discord/link?token=${encodeURIComponent(token)}`;
  return interactionLinkButtonResponse({
    content: "Open ShardStash to confirm linking. This link expires in 10 minutes and works once.",
    label: "Link ShardStash account",
    url,
    ephemeral: true,
  });
}

async function handleStashShare(interaction) {
  const discordUser = discordUserFromInteraction(interaction);
  const db = getFirestore();
  const context = await loadLinkedUserContext(db, discordUser.id);
  if (!context.linked) {
    return notLinkedResponse();
  }

  if (!context.publicShareId) {
    return collectionsPageButton(
      "Turn on a public trade list on ShardStash first (Collection → ISO/UFT share), then run `/stash share` again.",
    );
  }

  const refreshed = await refreshUserShare(db, context);
  if (!refreshed.ok) {
    if (refreshed.reason === "not_owner") {
      return collectionsPageButton(
        "Your saved public share id points at another collector's list. Create your own public trade list on ShardStash (Collection → ISO/UFT share), then run `/stash share` again.",
      );
    }
    return collectionsPageButton(
      "Your public trade list is not active. Enable sharing on ShardStash, then try again.",
    );
  }

  const shareUrl = buildShareUrl(refreshed.shareId, { campaign: "stash_share", medium: "app" });
  const summary = `Updated your public list: **${refreshed.isoCount}** ISO · **${refreshed.uftCount}** UFT\nCopy link: ${shareUrl}`;
  return interactionLinkButtonResponse({
    content: summary,
    label: "View on ShardStash",
    url: shareUrl,
    ephemeral: true,
  });
}

function skuLabel(skuId) {
  const sku = getSkuRecord(skuId);
  const card = sku?.card;
  if (!card) {
    return skuId;
  }
  if (card.category === "pin") {
    return card.displayName || skuId;
  }
  return card.displayName || skuId;
}

function formatSkuList(title, skuIds, limit = 20) {
  if (!skuIds.length) {
    return `**${title}**\n_None_`;
  }
  const slice = skuIds.slice(0, limit);
  const lines = slice.map((id) => `• ${skuLabel(id)}`);
  const suffix = skuIds.length > limit ? `\n_+${skuIds.length - limit} more_` : "";
  return `**${title}**\n${lines.join("\n")}${suffix}`;
}

function deliverChunkedEphemeralReply(chunks, { truncateLink = null } = {}) {
  const maxChunks = Math.min(chunks.length, MAX_DISCORD_MESSAGES);
  const truncated = chunks.length > maxChunks;
  let tail = chunks[maxChunks - 1] || "";
  if (truncated) {
    tail = `${tail}\n\n_List truncated._`;
    if (truncateLink) {
      tail = `${tail}\n${truncateLink}`;
    }
  }
  const usable = truncated ? [...chunks.slice(0, maxChunks - 1), tail] : chunks.slice(0, maxChunks);

  const initial = interactionMessageResponse(usable[0], { ephemeral: true });
  const followUps = usable.slice(1);
  return { initial, followUps, truncated };
}

async function handleIsoUftCommand(interaction, mode) {
  const discordUser = discordUserFromInteraction(interaction);
  const db = getFirestore();
  const context = await loadLinkedUserContext(db, discordUser.id);
  if (!context.linked) {
    return { initial: notLinkedResponse(), followUps: [] };
  }

  const filter = subcommandOption(interaction, "filter") || "all";
  const excludedIds = buildExcludedIdsForFilter(filter);
  excludedIds.add(mode === "iso" ? "uft" : "iso");
  const heading = mode === "iso" ? "My ShardStash ISO list" : "My ShardStash UFT list";

  const treeResult = buildIsoUftPostTree(context.entries, {
    matchKeep: context.matchKeep,
    format: "classic",
  });

  applyPinSeriesLeafExclusions(treeResult.tree, excludedIds);

  const footerUrl = context.publicShareId
    ? buildShareUrl(context.publicShareId, { campaign: "stash_iso_uft", medium: "app" })
    : null;

  const { chunks } = formatIsoUftPostWithDiscordChunks(treeResult.tree, excludedIds, {
    footerUrl,
    heading,
  });

  if (chunks.length === 1 && chunks[0].length <= DISCORD_MESSAGE_CHAR_LIMIT) {
    return { initial: interactionMessageResponse(chunks[0], { ephemeral: true }), followUps: [] };
  }

  return deliverChunkedEphemeralReply(chunks, { truncateLink: footerUrl });
}

async function handleFindMatches(interaction) {
  const discordUser = discordUserFromInteraction(interaction);
  const db = getFirestore();
  const context = await loadLinkedUserContext(db, discordUser.id);
  if (!context.linked) {
    return notLinkedResponse();
  }

  const targetId = interaction.data?.target_id;
  const messages = interaction.data?.resolved?.messages;
  const message = messages?.[targetId];
  const content = message?.content || "";
  if (!content.trim()) {
    return interactionMessageResponse(
      "That message has no text to parse (image-only posts are not supported yet).",
      { ephemeral: true },
    );
  }

  const parsed = parseTradeMessageContent(content);
  const { isoSet: yourIso, uftSet: yourUft } = computeUserSkuSets(
    context.entries,
    context.matchKeep,
  );

  const theirIso = new Set(parsed.iso);
  const theirUft = new Set(parsed.uft);

  const youCanOffer = [...theirIso].filter((sku) => yourUft.has(sku));
  const theyHaveYouNeed = [...theirUft].filter((sku) => yourIso.has(sku));

  const sections = [
    formatSkuList("You can offer them", youCanOffer),
    formatSkuList("They have what you need", theyHaveYouNeed),
  ];

  if (parsed.ambiguous.length) {
    const clar = parsed.ambiguous.map((a) => `${a.name} (${a.options.join(" / ")})`).join("\n");
    sections.push(`**Needs clarification**\n${clar}`);
  }
  if (parsed.unmatched.length) {
    sections.push(`**Unmatched lines**\n${parsed.unmatched.map((l) => `• ${l}`).join("\n")}`);
  }

  const shareLine = context.publicShareId
    ? `\n\nMy list: ${buildShareUrl(context.publicShareId, { campaign: "stash_match", medium: "app" })}`
    : "";

  const snippet = [
    youCanOffer.length ? `I can offer: ${youCanOffer.map(skuLabel).join(", ")}` : null,
    theyHaveYouNeed.length
      ? `You have what I need: ${theyHaveYouNeed.map(skuLabel).join(", ")}`
      : null,
  ]
    .filter(Boolean)
    .join("\n");

  const body = `${sections.join("\n\n")}${snippet ? `\n\n**Copy-ready reply**\n\`\`\`\n${snippet}${shareLine}\n\`\`\`` : shareLine}`;

  if (body.length <= DISCORD_MESSAGE_CHAR_LIMIT) {
    return interactionMessageResponse(body, { ephemeral: true });
  }

  return interactionMessageResponse(
    `${sections.join("\n\n").slice(0, DISCORD_MESSAGE_CHAR_LIMIT - 20)}\n…`,
    { ephemeral: true },
  );
}

async function routeInteraction(interaction) {
  if (interaction.type === 2 && interaction.data?.name === "stash") {
    const sub = subcommandName(interaction);
    if (sub === "link") {
      return { initial: await handleStashLink(interaction), followUps: [] };
    }
    if (sub === "share") {
      return { initial: await handleStashShare(interaction), followUps: [] };
    }
    if (sub === "iso") {
      return handleIsoUftCommand(interaction, "iso");
    }
    if (sub === "uft") {
      return handleIsoUftCommand(interaction, "uft");
    }
    return {
      initial: interactionMessageResponse("Unknown /stash subcommand.", { ephemeral: true }),
      followUps: [],
    };
  }

  if (interaction.type === 2 && interaction.data?.name === "Find matches in ShardStash") {
    return { initial: await handleFindMatches(interaction), followUps: [] };
  }

  return {
    initial: interactionMessageResponse("Unsupported command.", { ephemeral: true }),
    followUps: [],
  };
}

module.exports = {
  routeInteraction,
  handleStashLink,
  handleStashShare,
  handleIsoUftCommand,
  handleFindMatches,
  deliverChunkedEphemeralReply,
  discordUserFromInteraction,
};
