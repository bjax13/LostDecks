import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TestMemoryRouter } from "../../test/router.jsx";
import PrivacyPolicy from "./PrivacyPolicy.jsx";
import Terms from "./Terms.jsx";

describe("legal pages", () => {
  it("renders the privacy policy", () => {
    render(
      <TestMemoryRouter>
        <PrivacyPolicy />
      </TestMemoryRouter>,
    );
    expect(screen.getByRole("heading", { name: "Privacy Policy" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Terms of Use" })).toHaveAttribute("href", "/terms");
  });

  it("renders the terms of use", () => {
    render(
      <TestMemoryRouter>
        <Terms />
      </TestMemoryRouter>,
    );
    expect(screen.getByRole("heading", { name: "Terms of Use" })).toBeInTheDocument();
  });
});
