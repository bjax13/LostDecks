import { DEFAULT_OG_IMAGE } from "./siteMeta.js";

function ensureMetaBySelector({ selector, create }) {
  let element = document.head.querySelector(selector);
  if (!element) {
    element = create();
    document.head.appendChild(element);
  }
  return element;
}

function setMetaContent(selector, content) {
  const element = ensureMetaBySelector({
    selector,
    create: () => {
      const meta = document.createElement("meta");
      const match = selector.match(/\[(?:name|property)="([^"]+)"\]/);
      const attr = selector.includes("property=") ? "property" : "name";
      if (match?.[1]) {
        meta.setAttribute(attr, match[1]);
      }
      return meta;
    },
  });
  element.setAttribute("content", content);
}

function setCanonical(href) {
  const link = ensureMetaBySelector({
    selector: 'link[rel="canonical"]',
    create: () => {
      const created = document.createElement("link");
      created.setAttribute("rel", "canonical");
      return created;
    },
  });
  link.setAttribute("href", href);
}

/**
 * Updates document title, description, Open Graph, Twitter, and canonical link.
 * Mirrors functions/shareMeta.js injectShareMeta for client-side SPA navigation.
 */
export function applyDocumentMeta({ title, description, url, image = DEFAULT_OG_IMAGE }) {
  if (typeof title === "string" && title.length > 0) {
    document.title = title;
  }
  if (typeof description === "string" && description.length > 0) {
    setMetaContent('meta[name="description"]', description);
    setMetaContent('meta[property="og:description"]', description);
    setMetaContent('meta[name="twitter:description"]', description);
  }
  if (typeof title === "string" && title.length > 0) {
    setMetaContent('meta[property="og:title"]', title);
    setMetaContent('meta[name="twitter:title"]', title);
  }
  if (typeof url === "string" && url.length > 0) {
    setMetaContent('meta[property="og:url"]', url);
    setCanonical(url);
  }
  if (typeof image === "string" && image.length > 0) {
    setMetaContent('meta[property="og:image"]', image);
    setMetaContent('meta[name="twitter:image"]', image);
  }
}
