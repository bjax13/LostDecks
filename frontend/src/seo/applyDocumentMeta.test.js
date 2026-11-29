import { afterEach, describe, expect, it } from "vitest";
import { applyDocumentMeta } from "./applyDocumentMeta.js";

describe("applyDocumentMeta", () => {
  afterEach(() => {
    document.title = "ShardStash";
    for (const node of document.head.querySelectorAll(
      'meta[name="description"], link[rel="canonical"]',
    )) {
      node.remove();
    }
  });

  it("sets title, description, and canonical on the document", () => {
    applyDocumentMeta({
      title: "Elsewhen #01 · Dun · Lost Tales Story Deck · ShardStash",
      description: "Browse Dun Elsewhen #01 from Lost Tales Story Deck on ShardStash.",
      url: "https://shardstash.web.app/collectibles/LT24-ELS-01/LT24-ELS-01-DUN",
    });

    expect(document.title).toBe("Elsewhen #01 · Dun · Lost Tales Story Deck · ShardStash");
    expect(document.querySelector('meta[name="description"]')?.getAttribute("content")).toMatch(
      /Elsewhen #01/,
    );
    expect(document.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe(
      "https://shardstash.web.app/collectibles/LT24-ELS-01/LT24-ELS-01-DUN",
    );
    expect(document.querySelector('meta[property="og:url"]')?.getAttribute("content")).toBe(
      "https://shardstash.web.app/collectibles/LT24-ELS-01/LT24-ELS-01-DUN",
    );
  });
});
