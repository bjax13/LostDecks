import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../lib/tradeShares.js", () => ({
  fetchShareSnapshot: vi.fn(),
  formatShareUpdatedAt: vi.fn(() => null),
  isShareStale: vi.fn(() => false),
}));

import { fetchShareSnapshot } from "../../lib/tradeShares.js";
import PublicTradeListPage from "./index.jsx";

function renderAt(shareId) {
  return render(
    <MemoryRouter initialEntries={[`/t/${shareId}`]}>
      <Routes>
        <Route path="/t/:shareId" element={<PublicTradeListPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("PublicTradeListPage load status", () => {
  beforeEach(() => {
    vi.mocked(fetchShareSnapshot).mockReset();
  });

  it("shows unavailable when the share doc is missing or revoked", async () => {
    vi.mocked(fetchShareSnapshot).mockResolvedValue(null);

    renderAt("gone-share");

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: /isn't shared anymore/i })).toBeInTheDocument();
    });
  });

  it("shows a retry message when the fetch fails instead of a revoked message", async () => {
    vi.mocked(fetchShareSnapshot).mockRejectedValue(new Error("network down"));

    renderAt("valid-share");

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: /couldn't load this trade list/i }),
      ).toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: /try again/i })).toBeInTheDocument();
    expect(screen.queryByText(/isn't shared anymore/i)).not.toBeInTheDocument();
  });

  it("shows unavailable when Firestore denies read (permission-denied)", async () => {
    vi.mocked(fetchShareSnapshot).mockResolvedValueOnce(null);

    renderAt("revoked-share");

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: /isn't shared anymore/i })).toBeInTheDocument();
    });
    expect(screen.queryByRole("button", { name: /try again/i })).not.toBeInTheDocument();
  });

  it("renders ISO and UFT lists for a public snapshot", async () => {
    vi.mocked(fetchShareSnapshot).mockResolvedValueOnce({
      id: "abc",
      displayName: "Pat",
      iso: "LT24-ELS-01-DUN",
      uft: "",
      updatedAt: { toDate: () => new Date("2025-01-01T12:00:00Z") },
    });

    renderAt("abc");

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: /Pat's trade list/i })).toBeInTheDocument();
    });
    expect(screen.getByRole("heading", { name: "ISO (looking for)" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "UFT (up for trade)" })).toBeInTheDocument();
  });
});
