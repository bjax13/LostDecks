import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CTA_CLICKED } from "../../../analytics/events.js";
import { TestMemoryRouter } from "../../../test/router.jsx";
import HomeHero from "./HomeHero.jsx";

const mockUseAuth = vi.hoisted(() => vi.fn());
const mockCaptureEvent = vi.hoisted(() => vi.fn());

vi.mock("../../../contexts/AuthContext", () => ({
  useAuth: () => mockUseAuth(),
}));

vi.mock("../../../analytics/posthog.js", () => ({
  captureEvent: (...args) => mockCaptureEvent(...args),
}));

function renderHero() {
  return render(
    <TestMemoryRouter>
      <HomeHero />
    </TestMemoryRouter>,
  );
}

const H1 = "Find trades for your Brandon Sanderson cards and pins.";
const SUBHEAD =
  "Track your Cosmere collection in minutes, flag your extras and wants, and get matched with collectors ready to swap.";

beforeEach(() => {
  vi.clearAllMocks();
  mockUseAuth.mockReturnValue({ user: null, loading: false });
});

describe("HomeHero", () => {
  it("renders approved hero copy and a single primary CTA", () => {
    renderHero();

    expect(screen.getByRole("heading", { level: 1, name: H1 })).toBeInTheDocument();
    expect(screen.getByText(SUBHEAD)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Find my trades" })).toHaveAttribute(
      "href",
      "/getting-started",
    );
    expect(screen.getAllByRole("link", { name: /find my trades/i })).toHaveLength(1);
  });

  it("shows quiet sign-in link for guests and hides it when signed in", () => {
    const { unmount } = renderHero();

    const signInLink = screen.getByRole("link", { name: "Already have a list? Sign in" });
    expect(signInLink).toHaveAttribute("href", "/auth/login");

    unmount();
    mockUseAuth.mockReturnValue({
      user: { uid: "u1", displayName: "Pat" },
      loading: false,
    });
    renderHero();

    expect(
      screen.queryByRole("link", { name: "Already have a list? Sign in" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText(/welcome back, pat/i)).toBeInTheDocument();
  });

  it("fires cta_clicked with hero_primary when the primary CTA is clicked", async () => {
    const user = userEvent.setup({ delay: null });
    renderHero();

    await user.click(screen.getByRole("link", { name: "Find my trades" }));

    expect(mockCaptureEvent).toHaveBeenCalledTimes(1);
    expect(mockCaptureEvent).toHaveBeenCalledWith(CTA_CLICKED, { cta: "hero_primary" });
  });
});
