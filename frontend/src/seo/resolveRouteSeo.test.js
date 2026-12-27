import { describe, expect, it } from "vitest";
import { resolveRouteSeo } from "./resolveRouteSeo.js";

describe("resolveRouteSeo", () => {
  it("returns home defaults for /", () => {
    const meta = resolveRouteSeo("/");
    expect(meta.title).toBe("ShardStash");
    expect(meta.url).toBe("https://shardstash.web.app/");
    expect(meta.description).toMatch(/Lost Tales Story Deck/);
  });

  it("returns collectibles listing meta", () => {
    const meta = resolveRouteSeo("/collectibles");
    expect(meta.title).toBe("Collectibles · ShardStash");
    expect(meta.url).toBe("https://shardstash.web.app/collectibles");
  });

  it("builds card finish title, description, and canonical", () => {
    const meta = resolveRouteSeo("/collectibles/LT24-ELS-01/LT24-ELS-01-DUN");
    expect(meta.title).toBe(
      "Elsecaller #01 · Dun · Stormlight Lost Tales — Story Deck · ShardStash",
    );
    expect(meta.description).toMatch(/Elsecaller #01/);
    expect(meta.description).toMatch(/Stormlight Lost Tales/);
    expect(meta.url).toBe("https://shardstash.web.app/collectibles/LT24-ELS-01/LT24-ELS-01-DUN");
  });

  it("builds pin detail meta without a finish segment", () => {
    const meta = resolveRouteSeo("/collectibles/PIN-CF-01");
    expect(meta.title).toMatch(/ChasmFriends/);
    expect(meta.url).toBe("https://shardstash.web.app/collectibles/PIN-CF-01");
  });

  it("normalizes trailing slashes, admin routes, query strings, and unknown paths", () => {
    expect(resolveRouteSeo("/collectibles/").pathname).toBe("/collectibles");
    expect(resolveRouteSeo("/admin/reports").title).toBe("Admin · ShardStash");
    expect(resolveRouteSeo("/terms?ref=footer").pathname).toBe("/terms");
    expect(resolveRouteSeo("/discord/link").title).toBe("Link Discord · ShardStash");
    expect(resolveRouteSeo(null).pathname).toBe("/");
    expect(resolveRouteSeo("/does-not-exist").title).toBe("Page not found · ShardStash");
  });
});
