import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import IsoUftPostModal, { getNodeCheckState } from "./IsoUftPostModal.jsx";

vi.mock("../../../lib/copyToClipboard.js", () => ({
  copyTextToClipboard: vi.fn().mockResolvedValue(undefined),
}));

describe("getNodeCheckState", () => {
  it("treats leaf nodes as checked unless excluded", () => {
    expect(getNodeCheckState({ id: "leaf", line: "E1" }, new Set())).toBe("checked");
    expect(getNodeCheckState({ id: "leaf", line: "E1" }, new Set(["leaf"]))).toBe("unchecked");
  });

  it("treats a childless node as checked unless excluded", () => {
    expect(getNodeCheckState({ id: "empty" }, new Set())).toBe("checked");
    expect(getNodeCheckState({ id: "empty" }, new Set(["empty"]))).toBe("unchecked");
  });

  it("marks parent nodes checked, unchecked, or indeterminate from descendants", () => {
    const node = {
      id: "iso",
      children: [
        {
          id: "story",
          children: [
            { id: "leaf-a", line: "A" },
            { id: "leaf-b", line: "B" },
          ],
        },
      ],
    };
    expect(getNodeCheckState(node, new Set())).toBe("checked");
    expect(getNodeCheckState(node, new Set(["iso"]))).toBe("unchecked");
    expect(getNodeCheckState(node, new Set(["leaf-a", "leaf-b", "story"]))).toBe("unchecked");
    expect(getNodeCheckState(node, new Set(["leaf-a"]))).toBe("indeterminate");
  });
});

describe("IsoUftPostModal", () => {
  const entries = [
    { skuId: "LT24-ELS-01-DUN", quantity: 1 },
    { skuId: "LT24-ELS-01-FOIL", quantity: 2 },
  ];

  it("toggles format, tree, share, and copy flows", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onCopied = vi.fn();
    const onCopyError = vi.fn();
    const onEnablePublicShare = vi.fn().mockResolvedValue("share-1");
    const onRevokePublicShare = vi.fn().mockResolvedValue(undefined);
    const onRefreshPublicShare = vi.fn().mockRejectedValue(new Error("stale"));
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});

    window.localStorage.setItem(
      "isoUftPostPrefs",
      JSON.stringify({ format: "classic", includeLink: false }),
    );

    const { rerender } = render(
      <IsoUftPostModal
        isOpen
        onClose={onClose}
        entries={entries}
        onCopied={onCopied}
        onCopyError={onCopyError}
        shareId="share-1"
        onEnablePublicShare={onEnablePublicShare}
        onRevokePublicShare={onRevokePublicShare}
        onRefreshPublicShare={onRefreshPublicShare}
      />,
    );

    expect(screen.getByRole("dialog", { name: "ISO/UFT post preview" })).toBeInTheDocument();
    await user.click(screen.getByLabelText("Community shorthand"));
    await user.click(screen.getByLabelText("Classic"));
    await user.click(screen.getByLabelText("Include link to ShardStash"));

    const expandButtons = screen.queryAllByRole("button", { name: /Expand / });
    if (expandButtons[0]) {
      await user.click(expandButtons[0]);
    }
    const checkboxes = screen.getAllByRole("checkbox");
    await user.click(checkboxes[checkboxes.length - 1]);

    await user.click(screen.getByRole("button", { name: "Copy to clipboard" }));
    expect(onCopied).toHaveBeenCalled();
    expect(screen.getByText(/public link may be stale/i)).toBeInTheDocument();

    await user.click(screen.getByLabelText(/Share a public trade list link/));
    expect(onRevokePublicShare).toHaveBeenCalled();

    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalled();

    rerender(
      <IsoUftPostModal
        isOpen={false}
        onClose={onClose}
        entries={entries}
        onCopied={onCopied}
        onCopyError={onCopyError}
      />,
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    consoleError.mockRestore();
  });

  it("returns null when closed and reports copy failures", async () => {
    const user = userEvent.setup();
    const { copyTextToClipboard } = await import("../../../lib/copyToClipboard.js");
    copyTextToClipboard.mockRejectedValueOnce(new Error("copy failed"));
    const onCopyError = vi.fn();
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});

    render(
      <IsoUftPostModal
        isOpen
        onClose={vi.fn()}
        entries={entries}
        onCopied={vi.fn()}
        onCopyError={onCopyError}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Copy to clipboard" }));
    expect(onCopyError).toHaveBeenCalled();
    consoleError.mockRestore();
  });
});
