"use strict";

const { getCollectibleRecord, getSkuRecord } = require("./discord/collectibles");

const SITE_NAME = "ShardStash";
const SITE_URL = "https://shardstash.web.app";
const DEFAULT_TITLE = SITE_NAME;
const DEFAULT_DESCRIPTION =
  "Track your Lost Tales Story Deck cards and ChasmFriends pins, and find collectors to trade with.";
const DEFAULT_IMAGE = `${SITE_URL}/og-image.png`;

const COLLECTIBLE_DETAIL = /^\/collectibles\/([^/]+)(?:\/([^/]+))?\/?$/;
const PIN_OG_IMAGE_SIZE = 800;

function isExcessCollectiblesPathDepth(normalized) {
  const parts = normalized.split("/").filter(Boolean);
  return parts[0] === "collectibles" && parts.length > 3;
}

const STATIC_PAGE_META = {
  "/": {
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
  },
  "/about": {
    title: `About · ${SITE_NAME}`,
    description:
      "What ShardStash is, who maintains it, and how to send feedback about Lost Tales and ChasmFriends collecting.",
  },
  "/collectibles": {
    title: `Collectibles · ${SITE_NAME}`,
    description:
      "Browse the Lost Tales Story Deck and ChasmFriends pin catalog. View finishes, set details, and trade info.",
  },
  "/getting-started": {
    title: `Getting started · ${SITE_NAME}`,
    description:
      "Set up your ShardStash collection, share ISO/UFT lists, and find trading matches with other collectors.",
  },
};

function absoluteUrl(pathname) {
  if (typeof pathname !== "string" || !pathname.startsWith("/")) {
    return SITE_URL;
  }
  return `${SITE_URL}${pathname}`;
}

function collectibleDetailPath(collectibleId, skuId) {
  const id = typeof collectibleId === "string" ? collectibleId.trim() : "";
  if (!id) {
    return null;
  }
  const sku = typeof skuId === "string" ? skuId.trim() : "";
  if (!sku || sku === id) {
    return `/collectibles/${id}`;
  }
  return `/collectibles/${id}/${sku}`;
}

function formatFinishLabel(finish) {
  if (!finish || typeof finish !== "string") {
    return "";
  }
  const lower = finish.toLowerCase();
  return `${lower.charAt(0).toUpperCase()}${lower.slice(1)}`;
}

function pinOgImageUrl(collectible) {
  if (!collectible || collectible.collectibleType !== "pin") {
    return null;
  }
  const version = collectible.image;
  if (typeof version !== "number" || !Number.isInteger(version) || version <= 0) {
    return null;
  }
  const pinId = collectible.id;
  if (typeof pinId !== "string" || !/^PIN-([A-Z0-9]{2,6})-\d{2,3}$/.test(pinId)) {
    return null;
  }
  return `${SITE_URL}/pin-images/${pinId}-800.webp?v=${version}`;
}

function buildCollectibleDetailMeta(collectibleId, skuId) {
  const card = collectibleId ? getCollectibleRecord(collectibleId) : null;
  const skuRecord = skuId ? getSkuRecord(skuId) : null;

  if (!card) {
    const pathname =
      collectibleDetailPath(collectibleId, skuId) ?? `/collectibles/${collectibleId || "unknown"}`;
    return {
      title: `Collectible not found · ${SITE_NAME}`,
      description: "This collectible is not in the ShardStash catalog.",
      pathname,
      url: absoluteUrl(pathname),
      image: DEFAULT_IMAGE,
      notFound: true,
    };
  }

  const finish = skuRecord?.finish ?? null;
  const finishLabel = finish ? formatFinishLabel(finish) : "";
  const finishPhrase = finishLabel ? ` ${finishLabel}` : "";
  const pathname =
    collectibleDetailPath(collectibleId, skuId ?? skuRecord?.skuId ?? null) ??
    `/collectibles/${collectibleId}`;

  const title = finishLabel
    ? `${card.displayName} · ${finishLabel} · ${card.setName} · ${SITE_NAME}`
    : `${card.displayName} · ${card.setName} · ${SITE_NAME}`;

  const description = `Browse${finishPhrase} ${card.displayName} from ${card.setName} on ShardStash. Track your collection and find collectors to trade with.`;

  const pinImage = pinOgImageUrl(card);
  return {
    title,
    description,
    pathname,
    url: absoluteUrl(pathname),
    image: pinImage ?? DEFAULT_IMAGE,
    imageWidth: pinImage ? PIN_OG_IMAGE_SIZE : undefined,
    imageHeight: pinImage ? PIN_OG_IMAGE_SIZE : undefined,
    notFound: false,
  };
}

function notFoundMeta(pathname) {
  return {
    title: `Page not found · ${SITE_NAME}`,
    description: "This page does not exist on ShardStash.",
    pathname,
    url: absoluteUrl(pathname),
    image: DEFAULT_IMAGE,
    notFound: true,
  };
}

/**
 * @param {string} pathname — path only, no query
 * @returns {{ title: string, description: string, url: string, image: string, notFound: boolean }}
 */
function resolveRouteSeo(pathname) {
  const path = typeof pathname === "string" ? pathname.split("?")[0] : "/";
  const normalized = path.length > 1 && path.endsWith("/") ? path.slice(0, -1) : path || "/";

  if (isExcessCollectiblesPathDepth(normalized)) {
    return notFoundMeta(normalized);
  }

  const collectibleMatch = COLLECTIBLE_DETAIL.exec(normalized);
  if (collectibleMatch) {
    const [, collectibleId, skuId] = collectibleMatch;
    return buildCollectibleDetailMeta(collectibleId, skuId);
  }

  const staticMeta = STATIC_PAGE_META[normalized];
  if (staticMeta) {
    return {
      ...staticMeta,
      url: absoluteUrl(normalized),
      image: DEFAULT_IMAGE,
      notFound: false,
    };
  }

  return notFoundMeta(normalized);
}

/**
 * @param {string} pathname
 * @returns {{ handled: boolean, invalid: boolean }}
 */
function isRouteMetaPath(pathname) {
  if (typeof pathname !== "string") {
    return { handled: false, invalid: false };
  }
  const path = pathname.split("?")[0];
  const normalized = path.length > 1 && path.endsWith("/") ? path.slice(0, -1) : path || "/";

  if (
    normalized === "/" ||
    STATIC_PAGE_META[normalized] ||
    COLLECTIBLE_DETAIL.test(normalized) ||
    isExcessCollectiblesPathDepth(normalized)
  ) {
    return { handled: true, invalid: false };
  }
  return { handled: false, invalid: false };
}

/**
 * @param {string} pathname
 * @returns {{ pathname: string, invalid: boolean }}
 */
function parseRouteMetaPath(pathname) {
  if (typeof pathname !== "string") {
    return { pathname: "/", invalid: false };
  }
  let path = pathname.split("?")[0];
  try {
    path = decodeURI(path);
  } catch {
    return { pathname: "/", invalid: true };
  }
  const normalized = path.length > 1 && path.endsWith("/") ? path.slice(0, -1) : path || "/";
  return { pathname: normalized, invalid: false };
}

module.exports = {
  SITE_URL,
  DEFAULT_IMAGE,
  resolveRouteSeo,
  buildCollectibleDetailMeta,
  collectibleDetailPath,
  pinOgImageUrl,
  isRouteMetaPath,
  parseRouteMetaPath,
  isExcessCollectiblesPathDepth,
  PIN_OG_IMAGE_SIZE,
  STATIC_PAGE_META,
};
