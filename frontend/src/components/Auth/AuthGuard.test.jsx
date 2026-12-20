import { render, screen } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TestMemoryRouter } from "../../test/router.jsx";
import AuthGuard from "./AuthGuard.jsx";

const mockUseAuth = vi.fn();
const mockUseGuestPreview = vi.fn();

vi.mock("../../contexts/AuthContext", () => ({
  useAuth: () => mockUseAuth(),
}));

vi.mock("../../contexts/GuestPreviewContext.jsx", () => ({
  useGuestPreview: () => mockUseGuestPreview(),
}));

describe("AuthGuard (unit)", () => {
  beforeEach(() => {
    mockUseGuestPreview.mockReturnValue({ isGuestPreview: false });
  });

  it("renders fallback when loading", () => {
    mockUseAuth.mockReturnValue({ user: null, loading: true });
    render(
      <TestMemoryRouter initialEntries={["/"]}>
        <AuthGuard fallback={<p>Loading…</p>}>
          <div>Protected</div>
        </AuthGuard>
      </TestMemoryRouter>,
    );
    expect(screen.getByText("Loading…")).toBeInTheDocument();
    expect(screen.queryByText("Protected")).not.toBeInTheDocument();
  });

  it("redirects to login when not loading and no user", () => {
    mockUseAuth.mockReturnValue({ user: null, loading: false });
    render(
      <TestMemoryRouter initialEntries={["/protected"]}>
        <Routes>
          <Route
            path="/protected"
            element={
              <AuthGuard>
                <div>Protected</div>
              </AuthGuard>
            }
          />
          <Route path="/auth/login" element={<div>Login page</div>} />
        </Routes>
      </TestMemoryRouter>,
    );
    expect(screen.getByText("Login page")).toBeInTheDocument();
    expect(screen.queryByText("Protected")).not.toBeInTheDocument();
  });

  it("renders children when user is authenticated", () => {
    mockUseAuth.mockReturnValue({ user: { uid: "u1" }, loading: false });
    render(
      <TestMemoryRouter initialEntries={["/"]}>
        <AuthGuard>
          <div>Protected</div>
        </AuthGuard>
      </TestMemoryRouter>,
    );
    expect(screen.getByText("Protected")).toBeInTheDocument();
  });

  it("uses custom redirectTo when provided", () => {
    mockUseAuth.mockReturnValue({ user: null, loading: false });
    render(
      <TestMemoryRouter initialEntries={["/protected"]}>
        <Routes>
          <Route
            path="/protected"
            element={
              <AuthGuard redirectTo="/custom-login">
                <div>Protected</div>
              </AuthGuard>
            }
          />
          <Route path="/custom-login" element={<div>Custom login</div>} />
        </Routes>
      </TestMemoryRouter>,
    );
    expect(screen.getByText("Custom login")).toBeInTheDocument();
  });

  it("renders children for a guest preview without a signed-in user", () => {
    mockUseAuth.mockReturnValue({ user: null, loading: false });
    mockUseGuestPreview.mockReturnValue({ isGuestPreview: true });
    render(
      <TestMemoryRouter initialEntries={["/"]}>
        <AuthGuard>
          <div>Protected</div>
        </AuthGuard>
      </TestMemoryRouter>,
    );
    expect(screen.getByText("Protected")).toBeInTheDocument();
  });
});
