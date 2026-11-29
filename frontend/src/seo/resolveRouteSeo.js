import { SITE_NAME } from "../brand.js";
import { buildCollectibleDetailMeta } from "./collectiblePageMeta.js";
import { absoluteUrl, DEFAULT_DESCRIPTION, DEFAULT_TITLE } from "./siteMeta.js";

const COLLECTIBLE_DETAIL = /^\/collectibles\/([^/]+)(?:\/([^/]+))?\/?$/;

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
  "/privacy": {
    title: `Privacy Policy · ${SITE_NAME}`,
    description: "How ShardStash handles account data, analytics, and third-party services.",
  },
  "/terms": {
    title: `Terms of Use · ${SITE_NAME}`,
    description: "Terms for using ShardStash to track collectibles and connect with other traders.",
  },
  "/collections": {
    title: `Your collection · ${SITE_NAME}`,
    description: DEFAULT_DESCRIPTION,
  },
  "/matches": {
    title: `Matches · ${SITE_NAME}`,
    description: "Find collectors with complementary ISO and UFT lists on ShardStash.",
  },
  "/account": {
    title: `Account · ${SITE_NAME}`,
    description: DEFAULT_DESCRIPTION,
  },
  "/auth/login": {
    title: `Sign in · ${SITE_NAME}`,
    description: "Sign in to ShardStash to track your collection and find trade matches.",
  },
  "/auth/register": {
    title: `Create account · ${SITE_NAME}`,
    description: "Create a ShardStash account to track cards, pins, and trading preferences.",
  },
  "/auth/forgot": {
    title: `Reset password · ${SITE_NAME}`,
    description: "Request a password reset email for your ShardStash account.",
  },
};

function notFoundMeta() {
  return {
    title: `Page not found · ${SITE_NAME}`,
    description: "This page does not exist on ShardStash.",
    pathname: "/404",
  };
}

/**
 * @param {string} pathname
 * @returns {{ title: string, description: string, pathname: string, url: string }}
 */
export function resolveRouteSeo(pathname) {
  const path = typeof pathname === "string" ? pathname.split("?")[0] : "/";
  const normalized = path.length > 1 && path.endsWith("/") ? path.slice(0, -1) : path || "/";

  const collectibleMatch = COLLECTIBLE_DETAIL.exec(normalized);
  if (collectibleMatch) {
    const [, collectibleId, skuId] = collectibleMatch;
    const meta = buildCollectibleDetailMeta(collectibleId, skuId);
    return {
      title: meta.title,
      description: meta.description,
      pathname: meta.pathname,
      url: meta.url,
    };
  }

  if (normalized.startsWith("/admin")) {
    return {
      title: `Admin · ${SITE_NAME}`,
      description: DEFAULT_DESCRIPTION,
      pathname: normalized,
      url: absoluteUrl(normalized),
    };
  }

  if (normalized.startsWith("/t/")) {
    return {
      title: `Shared trade list · ${SITE_NAME}`,
      description: "View a collector's ISO and UFT list shared on ShardStash.",
      pathname: normalized,
      url: absoluteUrl(normalized),
    };
  }

  const staticMeta = STATIC_PAGE_META[normalized];
  if (staticMeta) {
    return {
      ...staticMeta,
      pathname: normalized,
      url: absoluteUrl(normalized),
    };
  }

  return {
    ...notFoundMeta(),
    pathname: normalized,
    url: absoluteUrl(normalized),
  };
}
