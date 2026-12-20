import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TestMemoryRouter } from "../../test/router.jsx";
import { GuestAccountPreview, GuestCollectionPreview, GuestMatchesPreview } from "./index.jsx";

function renderPreview(ui) {
  return render(<TestMemoryRouter>{ui}</TestMemoryRouter>);
}

describe("guest preview pages", () => {
  it("shows an empty collection preview with sign-in actions", () => {
    renderPreview(<GuestCollectionPreview />);
    expect(screen.getByRole("heading", { name: "Your Collection" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(/previewing ShardStash as a guest/i);
    expect(screen.getByText("No collectibles catalogued yet")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Sign in" })[0]).toHaveAttribute(
      "href",
      "/auth/login",
    );
  });

  it("shows matches preview copy without counterparties", () => {
    renderPreview(<GuestMatchesPreview />);
    expect(screen.getByRole("heading", { name: "Matches" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "No reciprocal matches yet" })).toBeInTheDocument();
    expect(screen.getByText(/does not join matching/i)).toBeInTheDocument();
  });

  it("shows a guest account preview without save controls", () => {
    renderPreview(<GuestAccountPreview />);
    expect(screen.getByRole("heading", { name: "Account Settings" })).toBeInTheDocument();
    expect(screen.getByText("Guest")).toBeInTheDocument();
    expect(screen.getByText("Not signed in")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /save/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /delete/i })).not.toBeInTheDocument();
  });
});
