import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import MatchesToolbar from "./MatchesToolbar.jsx";

describe("MatchesToolbar", () => {
  it("forwards search, lane, sort, and reset interactions", async () => {
    const user = userEvent.setup();
    const onSearchChange = vi.fn();
    const onLaneChange = vi.fn();
    const onSortFieldChange = vi.fn();
    const onToggleSortDirection = vi.fn();
    const onReset = vi.fn();

    const { rerender } = render(
      <MatchesToolbar
        searchTerm=""
        onSearchChange={onSearchChange}
        laneFilter="all"
        onLaneChange={onLaneChange}
        sortField="displayName"
        onSortFieldChange={onSortFieldChange}
        sortDirection="asc"
        onToggleSortDirection={onToggleSortDirection}
        resultCount={2}
        totalCount={5}
        onReset={onReset}
      />,
    );

    await user.type(screen.getByLabelText("Search"), "ada");
    expect(onSearchChange).toHaveBeenCalled();

    await user.selectOptions(
      screen.getByLabelText("Lane"),
      screen.getByLabelText("Lane").querySelectorAll("option")[1].value,
    );
    expect(onLaneChange).toHaveBeenCalled();

    await user.selectOptions(
      screen.getByLabelText("Sort by"),
      screen.getByLabelText("Sort by").querySelectorAll("option")[1].value,
    );
    expect(onSortFieldChange).toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Sort ascending" }));
    expect(onToggleSortDirection).toHaveBeenCalled();

    rerender(
      <MatchesToolbar
        searchTerm="ada"
        onSearchChange={onSearchChange}
        laneFilter="all"
        onLaneChange={onLaneChange}
        sortField="displayName"
        onSortFieldChange={onSortFieldChange}
        sortDirection="desc"
        onToggleSortDirection={onToggleSortDirection}
        resultCount={2}
        totalCount={5}
        onReset={onReset}
      />,
    );
    expect(screen.getByRole("button", { name: "Sort descending" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Reset filters" }));
    expect(onReset).toHaveBeenCalled();
  });
});
