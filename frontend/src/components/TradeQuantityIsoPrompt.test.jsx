import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import TradeQuantityIsoPrompt from "./TradeQuantityIsoPrompt.jsx";

describe("TradeQuantityIsoPrompt", () => {
  it("renders nothing when closed", () => {
    const { container } = render(
      <TradeQuantityIsoPrompt
        open={false}
        tradeQuantity={1}
        direction="iso-to-trade"
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("offers ISO removal copy with sku label", async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    render(
      <TradeQuantityIsoPrompt
        open
        skuLabel="Elsa DUN"
        tradeQuantity={2}
        direction="iso-to-trade"
        onConfirm={onConfirm}
        onCancel={vi.fn()}
      />,
    );
    expect(screen.getByRole("dialog")).toHaveTextContent(/Elsa DUN/);
    await user.click(screen.getByRole("button", { name: /remove iso and save/i }));
    expect(onConfirm).toHaveBeenCalled();
  });

  it("offers trade-to-iso copy without a label", () => {
    render(
      <TradeQuantityIsoPrompt
        open
        tradeQuantity={1}
        direction="trade-to-iso"
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />,
    );
    expect(screen.getByRole("dialog")).toHaveTextContent(/Mark ISO and stop offering/i);
    expect(screen.getByRole("button", { name: /mark iso and save/i })).toBeInTheDocument();
  });
});
