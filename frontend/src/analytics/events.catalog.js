import {
  AI_PHOTO_IMPORT_ESTIMATED_COST,
  AI_PHOTO_IMPORT_ITEMS_ADJUSTED,
  AI_PHOTO_IMPORT_ITEMS_CONFIRMED,
  AI_PHOTO_IMPORT_ITEMS_FOUND,
  AI_PHOTO_IMPORT_PHOTOS_SENT,
  BULK_IMPORT_APPLIED,
  CTA_CLICKED,
  GETTING_STARTED_SAVED,
  GETTING_STARTED_STEP,
  ISO_UFT_COPIED,
  ITEM_ADDED,
  LOGIN_COMPLETED,
  MATCHES_VIEWED,
  QR_PICKS_SAVED,
  SIGN_IN_PROMPTED,
  SIGNUP_COMPLETED,
  TRADE_FLAG_SET,
  TRADE_LIST_SHARED,
  TRADE_QUANTITY_CONFLICT,
  TRADE_QUANTITY_RESET,
  TRADE_QUANTITY_SET,
} from "./events.js";

/** Documented product analytics events for PostHog (names must match `events.js`). */
export const ANALYTICS_EVENT_CATALOG = {
  [SIGNUP_COMPLETED]: {
    description: "New account created",
    properties: { method: "password | google" },
  },
  [LOGIN_COMPLETED]: {
    description: "Returning user signed in",
    properties: { method: "password | google" },
  },
  [GETTING_STARTED_STEP]: {
    description: "Getting Started step viewed",
    properties: { step: "string", collectibleType: "string" },
  },
  [GETTING_STARTED_SAVED]: {
    description: "Getting Started collection saved",
    properties: { collectibleType: "string", rowCount: "number" },
  },
  [ITEM_ADDED]: {
    description: "Collection quantity increased or first added",
    properties: { skuId: "string", collectibleType: "string", source: "string" },
  },
  [BULK_IMPORT_APPLIED]: {
    description: "Bulk CSV import applied",
    properties: { created: "number", updated: "number", deleted: "number" },
  },
  [MATCHES_VIEWED]: {
    description: "Matches page loaded with results",
    properties: { matchCount: "number", callerOptedOut: "boolean", pageIndex: "number" },
  },
  [TRADE_FLAG_SET]: {
    description: "User set or cleared ISO / UFT on an item",
    properties: { flag: "iso | uft", skuId: "string" },
  },
  [TRADE_QUANTITY_SET]: {
    description: "User saved a for-trade count",
    properties: {
      source: "manual | csv | scan",
      surface: "collection | detail | visual_editor | csv | mobile | scan",
      lane: "dun | foil | pins | mixed",
      itemCount: "number",
      zeroCount: "number",
      isoConflictsResolved: "number",
    },
  },
  [TRADE_QUANTITY_RESET]: {
    description: "User reset for-trade count to automatic",
    properties: { source: "string", surface: "string", itemCount: "number" },
  },
  [TRADE_QUANTITY_CONFLICT]: {
    description: "For-trade write blocked or resolved a conflict",
    properties: {
      reason: "iso | concurrent_edit | invalid_csv",
      source: "string",
      outcome: "string",
    },
  },
  [ISO_UFT_COPIED]: {
    description: "ISO/UFT Discord post copied",
    properties: { format: "string", includeLink: "boolean", skippedEntries: "number" },
  },
  [TRADE_LIST_SHARED]: {
    description: "Public trade list link shared",
    properties: { method: "native | copy", source: "string" },
  },
  [SIGN_IN_PROMPTED]: {
    description: "Sign-in modal opened",
    properties: { reason: "string" },
  },
  [CTA_CLICKED]: {
    description: "Marketing or in-app CTA clicked",
    properties: { cta: "string" },
  },
  [QR_PICKS_SAVED]: {
    description: "QR or Nexus pending picks saved to collection",
    properties: {
      pick_count: "number",
      rows_written: "number",
      utm_source: "string | null",
      utm_campaign: "string | null",
      is_new_user: "boolean",
    },
  },
  [AI_PHOTO_IMPORT_PHOTOS_SENT]: {
    description: "AI photo import request sent",
    properties: { photoCount: "number" },
  },
  [AI_PHOTO_IMPORT_ITEMS_FOUND]: {
    description: "AI photo import returned candidates",
    properties: { itemCount: "number" },
  },
  [AI_PHOTO_IMPORT_ITEMS_ADJUSTED]: {
    description: "User edited AI photo import rows",
    properties: { adjustedCount: "number" },
  },
  [AI_PHOTO_IMPORT_ITEMS_CONFIRMED]: {
    description: "AI photo import applied to collection",
    properties: { confirmedCount: "number" },
  },
  [AI_PHOTO_IMPORT_ESTIMATED_COST]: {
    description: "AI photo import showed estimated cost",
    properties: { estimatedCostUsd: "number" },
  },
};
