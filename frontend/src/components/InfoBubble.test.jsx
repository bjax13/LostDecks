import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import InfoBubble from "./InfoBubble.jsx";

const HELP_TEXT = "Helpful details about this setting.";

function renderBubble() {
  return render(<InfoBubble label="About this setting">{HELP_TEXT}</InfoBubble>);
}

describe("InfoBubble", () => {
  it("keeps help text hidden until the trigger is used", () => {
    renderBubble();

    expect(screen.getByRole("button", { name: "About this setting" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    expect(screen.getByText(HELP_TEXT)).not.toBeVisible();
  });

  it("reveals help text on click so tap works without hover", async () => {
    const user = userEvent.setup();
    renderBubble();

    await user.click(screen.getByRole("button", { name: "About this setting" }));

    expect(screen.getByRole("button", { name: "About this setting" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    expect(screen.getByText(HELP_TEXT)).toBeVisible();
  });

  it("reveals help text on hover", async () => {
    const user = userEvent.setup();
    renderBubble();

    await user.hover(screen.getByRole("button", { name: "About this setting" }));

    expect(screen.getByText(HELP_TEXT)).toBeVisible();
  });

  it("reveals help text on keyboard focus", async () => {
    const user = userEvent.setup();
    renderBubble();

    await user.tab();

    expect(screen.getByRole("button", { name: "About this setting" })).toHaveFocus();
    expect(screen.getByText(HELP_TEXT)).toBeVisible();
  });

  it("hides help text when hover ends", async () => {
    const user = userEvent.setup();
    renderBubble();

    const trigger = screen.getByRole("button", { name: "About this setting" });
    await user.hover(trigger);
    expect(screen.getByText(HELP_TEXT)).toBeVisible();

    await user.unhover(trigger);

    expect(screen.getByText(HELP_TEXT)).not.toBeVisible();
  });

  it("hides help text on Escape", async () => {
    const user = userEvent.setup();
    renderBubble();

    await user.click(screen.getByRole("button", { name: "About this setting" }));
    expect(screen.getByText(HELP_TEXT)).toBeVisible();

    await user.keyboard("{Escape}");

    expect(screen.getByText(HELP_TEXT)).not.toBeVisible();
    expect(screen.getByRole("button", { name: "About this setting" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });

  it("unpins help text when pointerdown happens outside", async () => {
    const user = userEvent.setup();
    render(
      <div>
        <InfoBubble label="About this setting">{HELP_TEXT}</InfoBubble>
        <button type="button">Outside</button>
      </div>,
    );

    await user.click(screen.getByRole("button", { name: "About this setting" }));
    expect(screen.getByText(HELP_TEXT)).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Outside" }));

    expect(screen.getByText(HELP_TEXT)).not.toBeVisible();
  });

  it("places the end panel with a fixed box and closes on blur", async () => {
    const user = userEvent.setup();
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 200 });
    render(
      <InfoBubble label="About this setting" placement="end">
        {HELP_TEXT}
      </InfoBubble>,
    );

    const trigger = screen.getByRole("button", { name: "About this setting" });
    vi.spyOn(trigger, "getBoundingClientRect").mockReturnValue({
      top: 10,
      bottom: 30,
      left: 160,
      right: 190,
      width: 30,
      height: 20,
      x: 160,
      y: 10,
      toJSON: () => {},
    });

    await user.click(trigger);
    expect(screen.getByText(HELP_TEXT)).toBeVisible();
    window.dispatchEvent(new Event("resize"));
    window.dispatchEvent(new Event("scroll"));

    await user.click(document.body);
    trigger.blur();
    expect(screen.getByRole("button", { name: "About this setting" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });
});
