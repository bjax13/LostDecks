import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  GUEST_PREVIEW_STORAGE_KEY,
  GuestPreviewProvider,
  useGuestPreview,
} from "./GuestPreviewContext.jsx";

const mockUseAuth = vi.hoisted(() => vi.fn());

vi.mock("./AuthContext.jsx", () => ({
  useAuth: mockUseAuth,
}));

function Probe() {
  const { isGuestPreview, startGuestPreview, endGuestPreview } = useGuestPreview();
  return (
    <div>
      <p>{isGuestPreview ? "preview-on" : "preview-off"}</p>
      <button type="button" onClick={startGuestPreview}>
        Start
      </button>
      <button type="button" onClick={endGuestPreview}>
        End
      </button>
    </div>
  );
}

describe("GuestPreviewContext", () => {
  beforeEach(() => {
    sessionStorage.clear();
    mockUseAuth.mockReturnValue({ user: null, loading: false });
  });

  it("starts off for a signed-out visitor", () => {
    render(
      <GuestPreviewProvider>
        <Probe />
      </GuestPreviewProvider>,
    );
    expect(screen.getByText("preview-off")).toBeInTheDocument();
  });

  it("starts and ends a local preview without writing an auth user", async () => {
    const user = userEvent.setup();
    render(
      <GuestPreviewProvider>
        <Probe />
      </GuestPreviewProvider>,
    );

    await user.click(screen.getByRole("button", { name: "Start" }));
    expect(screen.getByText("preview-on")).toBeInTheDocument();
    expect(sessionStorage.getItem(GUEST_PREVIEW_STORAGE_KEY)).toBe("1");

    await user.click(screen.getByRole("button", { name: "End" }));
    expect(screen.getByText("preview-off")).toBeInTheDocument();
    expect(sessionStorage.getItem(GUEST_PREVIEW_STORAGE_KEY)).toBeNull();
  });

  it("restores a preview flag from sessionStorage", () => {
    sessionStorage.setItem(GUEST_PREVIEW_STORAGE_KEY, "1");
    render(
      <GuestPreviewProvider>
        <Probe />
      </GuestPreviewProvider>,
    );
    expect(screen.getByText("preview-on")).toBeInTheDocument();
  });

  it("clears preview when a real session appears", async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <GuestPreviewProvider>
        <Probe />
      </GuestPreviewProvider>,
    );
    await user.click(screen.getByRole("button", { name: "Start" }));
    expect(screen.getByText("preview-on")).toBeInTheDocument();

    mockUseAuth.mockReturnValue({ user: { uid: "u1" }, loading: false });
    rerender(
      <GuestPreviewProvider>
        <Probe />
      </GuestPreviewProvider>,
    );
    expect(screen.getByText("preview-off")).toBeInTheDocument();
    expect(sessionStorage.getItem(GUEST_PREVIEW_STORAGE_KEY)).toBeNull();
  });

  it("returns the default value outside the provider", () => {
    render(<Probe />);
    expect(screen.getByText("preview-off")).toBeInTheDocument();
  });
});
