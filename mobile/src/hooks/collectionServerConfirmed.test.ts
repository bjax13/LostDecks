import { serverConfirmedAfterFirestoreRead } from "./collectionServerConfirmed";

describe("serverConfirmedAfterFirestoreRead", () => {
  it("sets confirmed when the snapshot is from the server", () => {
    expect(serverConfirmedAfterFirestoreRead(false, { fromCache: false })).toBe(true);
    expect(serverConfirmedAfterFirestoreRead(false, undefined)).toBe(false);
  });

  it("keeps prior confirmation when the snapshot is cache-backed", () => {
    expect(serverConfirmedAfterFirestoreRead(false, { fromCache: true })).toBe(false);
    expect(serverConfirmedAfterFirestoreRead(true, { fromCache: true })).toBe(true);
  });

  it("does not clear confirmation on offline pull-to-refresh", () => {
    expect(serverConfirmedAfterFirestoreRead(true, { fromCache: true })).toBe(true);
    expect(serverConfirmedAfterFirestoreRead(false, { fromCache: true })).toBe(false);
  });
});
