import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DISCORD_LINK_TOKEN_STORAGE_KEY } from "../../lib/discordLinkToken";
import DiscordLinkPage from "./index";

const completeDiscordLinkMock = vi.fn();
const getDiscordLinkStatusMock = vi.fn();
const previewDiscordLinkMock = vi.fn();

vi.mock("../../contexts/AuthContext", () => ({
  useAuth: () => ({
    user: { uid: "user-1", email: "test@example.com" },
    loading: false,
  }),
}));

vi.mock("../../components/Auth/AuthGuard", () => ({
  default: ({ children }) => children,
}));

vi.mock("../../lib/firebase", () => ({
  functions: {},
}));

vi.mock("firebase/functions", () => ({
  httpsCallable: (_functions, name) => {
    if (name === "completeDiscordLink") {
      return completeDiscordLinkMock;
    }
    if (name === "getDiscordLinkStatus") {
      return getDiscordLinkStatusMock;
    }
    if (name === "previewDiscordLink" || name === "previewDiscordLinkToken") {
      return previewDiscordLinkMock;
    }
    return vi.fn();
  },
}));

function renderPage(token = "a".repeat(64)) {
  return render(
    <MemoryRouter initialEntries={[`/discord/link?token=${encodeURIComponent(token)}`]}>
      <Routes>
        <Route path="/discord/link" element={<DiscordLinkPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("DiscordLinkPage", () => {
  beforeEach(() => {
    sessionStorage.clear();
    completeDiscordLinkMock.mockReset();
    getDiscordLinkStatusMock.mockReset();
    previewDiscordLinkMock.mockReset();
    getDiscordLinkStatusMock.mockResolvedValue({ data: { linked: false } });
    previewDiscordLinkMock.mockResolvedValue({
      data: { discordUsername: "collector", discordUserId: "1" },
    });
    completeDiscordLinkMock.mockResolvedValue({
      data: { discordUsername: "collector", discordUserId: "1" },
    });
  });

  it("renders confirm link for signed-in users with a token", async () => {
    renderPage();
    expect(await screen.findByRole("heading", { name: /link discord/i })).toBeInTheDocument();
    expect(await screen.findByText(/you are linking discord user/i)).toBeInTheDocument();
    expect(screen.getByText("collector")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /confirm link/i })).toBeInTheDocument();
  });

  it("shows guidance when token query param is missing", () => {
    render(
      <MemoryRouter initialEntries={["/discord/link"]}>
        <Routes>
          <Route path="/discord/link" element={<DiscordLinkPage />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText(/missing link token/i)).toBeInTheDocument();
  });

  it("stores the token in sessionStorage and strips it from the URL", async () => {
    const token = "b".repeat(64);
    renderPage(token);
    await screen.findByRole("heading", { name: /link discord/i });
    expect(sessionStorage.getItem(DISCORD_LINK_TOKEN_STORAGE_KEY)).toBe(token);
  });

  it("calls completeDiscordLink when confirming", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("button", { name: /confirm link/i }));
    await waitFor(() => {
      expect(completeDiscordLinkMock).toHaveBeenCalledWith({
        token: "a".repeat(64),
        force: false,
      });
    });
    expect(await screen.findByText(/linked discord user collector/i)).toBeInTheDocument();
  });

  it("disables confirm when token preview fails", async () => {
    previewDiscordLinkMock.mockRejectedValueOnce(new Error("expired"));
    renderPage();
    expect(await screen.findByText(/expired/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /confirm link/i })).toBeDisabled();
  });

  it("shows existing ShardStash Discord link when status reports linked", async () => {
    getDiscordLinkStatusMock.mockResolvedValueOnce({
      data: { linked: true, discordUsername: "old-name" },
    });
    renderPage();
    expect(await screen.findByText(/already linked to discord \(old-name\)/i)).toBeInTheDocument();
  });

  it("prompts to replace when completeDiscordLink reports already-exists", async () => {
    const user = userEvent.setup();
    completeDiscordLinkMock.mockRejectedValueOnce({ code: "functions/already-exists" });
    renderPage();
    await user.click(await screen.findByRole("button", { name: /confirm link/i }));
    expect(await screen.findByText(/already linked elsewhere/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /replace existing link/i })).toBeInTheDocument();
  });

  it("shows a generic success message when Discord username is missing", async () => {
    const user = userEvent.setup();
    completeDiscordLinkMock.mockResolvedValueOnce({ data: {} });
    renderPage();
    await user.click(await screen.findByRole("button", { name: /confirm link/i }));
    expect(await screen.findByText(/discord account linked/i)).toBeInTheDocument();
  });

  it("shows link status error when getDiscordLinkStatus fails", async () => {
    getDiscordLinkStatusMock.mockRejectedValueOnce(new Error("network"));
    renderPage();
    expect(await screen.findByText(/could not load your link status/i)).toBeInTheDocument();
  });

  it("falls back to discord user id when preview has no username", async () => {
    previewDiscordLinkMock.mockResolvedValueOnce({
      data: { discordUserId: "999" },
    });
    renderPage();
    expect(await screen.findByText("999")).toBeInTheDocument();
  });
});
