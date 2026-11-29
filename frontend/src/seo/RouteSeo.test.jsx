import { render, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import RouteSeo from "./RouteSeo.jsx";

function AppShell({ initialPath }) {
  return (
    <MemoryRouter initialEntries={[initialPath]}>
      <RouteSeo />
      <Routes>
        <Route path="*" element={<div>page</div>} />
      </Routes>
    </MemoryRouter>
  );
}

describe("RouteSeo", () => {
  it("does not overwrite document meta on shared trade list routes", async () => {
    document.title = "Alex's trade list · ShardStash";
    const description = document.createElement("meta");
    description.setAttribute("name", "description");
    description.setAttribute("content", "ISO 5 · UFT 3 on ShardStash");
    document.head.appendChild(description);

    render(<AppShell initialPath="/t/abc123XYZ999" />);

    await waitFor(() => {
      expect(document.title).toBe("Alex's trade list · ShardStash");
      expect(document.querySelector('meta[name="description"]')?.getAttribute("content")).toBe(
        "ISO 5 · UFT 3 on ShardStash",
      );
    });
  });
});
