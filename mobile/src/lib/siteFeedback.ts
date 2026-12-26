/** Shared site-feedback contacts. Mirrors web `frontend/src/siteFeedback.js`. */

export const SITE_FEEDBACK_PLACES = ["Sanderson Collectors Guild", "Story Deck Bazaar"];
export const SITE_FEEDBACK_CONTACTS = ["gimpy_12", "1bjax"];
export const SITE_FEEDBACK_EMAIL = "shardstashinfo@gmail.com";
export const SITE_FEEDBACK_MAILTO_SUBJECT = "ShardStash feedback";
export const SITE_FEEDBACK_MAILTO = `mailto:${SITE_FEEDBACK_EMAIL}?subject=${encodeURIComponent(SITE_FEEDBACK_MAILTO_SUBJECT)}`;
