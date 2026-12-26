import React, { act } from "react";
import renderer from "react-test-renderer";
import { ErrorBanner } from "./ErrorBanner";

describe("ErrorBanner", () => {
  it("renders message text", () => {
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(<ErrorBanner message="Firestore write failed" />);
    });
    const flat = JSON.stringify(tree.toJSON());
    expect(flat).toContain("Firestore write failed");
  });
});
