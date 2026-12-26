import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TestMemoryRouter } from "../test/router.jsx";
import GuestPreviewBanner from "./GuestPreviewBanner.jsx";

describe("GuestPreviewBanner", () => {
  it("explains that the preview is unsaved and links to sign in", () => {
    render(
      <TestMemoryRouter>
        <GuestPreviewBanner />
      </TestMemoryRouter>,
    );
    expect(screen.getByRole("status")).toHaveTextContent("Nothing is saved");
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/auth/login");
  });
});
