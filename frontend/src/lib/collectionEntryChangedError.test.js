import { describe, expect, it } from "vitest";
import {
  CollectionEntryChangedError,
  formatCollectionWriteDeniedError,
} from "./collectionEntryChangedError.js";

describe("collectionEntryChangedError", () => {
  it("builds concurrent-edit errors with default copy", () => {
    const error = new CollectionEntryChangedError();
    expect(error.name).toBe("CollectionEntryChangedError");
    expect(error.code).toBe("concurrent-edit");
    expect(error.message).toBe("This item changed. Review it and try again.");
  });

  it("formats permission and not-found denials", () => {
    expect(formatCollectionWriteDeniedError({ code: "permission-denied" })).toMatch(
      /no longer in your collection/i,
    );
    expect(formatCollectionWriteDeniedError({ code: "not-found" })).toMatch(
      /no longer in your collection/i,
    );
    expect(formatCollectionWriteDeniedError({ code: "unavailable" })).toBeNull();
    expect(formatCollectionWriteDeniedError(null)).toBeNull();
  });
});
