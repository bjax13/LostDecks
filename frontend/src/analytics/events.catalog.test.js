import { describe, expect, it } from "vitest";
import { ANALYTICS_EVENT_CATALOG } from "./events.catalog.js";
import * as eventConstants from "./events.js";

describe("ANALYTICS_EVENT_CATALOG", () => {
  it("registers every exported analytics event constant", () => {
    const eventNames = Object.values(eventConstants);
    expect(eventNames.length).toBeGreaterThan(0);
    for (const name of eventNames) {
      expect(ANALYTICS_EVENT_CATALOG[name]).toBeDefined();
      expect(ANALYTICS_EVENT_CATALOG[name].description).toEqual(expect.any(String));
    }
  });

  it("documents trade_list_shared with method property", () => {
    expect(ANALYTICS_EVENT_CATALOG.trade_list_shared.properties.method).toContain("native");
    expect(ANALYTICS_EVENT_CATALOG.trade_list_shared.properties.method).toContain("copy");
  });
});
