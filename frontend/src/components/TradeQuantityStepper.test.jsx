import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { CollectionEntryChangedError } from "../lib/collectionEntryChangedError.js";
import TradeQuantityStepper from "./TradeQuantityStepper.jsx";

const matchKeep = { dun: 1, foil: 1, pins: 1 };

describe("TradeQuantityStepper", () => {
  it("shows automatic count until edited", () => {
    render(
      <TradeQuantityStepper
        entry={{ id: "doc-1", skuId: "LT24-ELS-01-DUN", quantity: 3, tradeFlag: null }}
        matchKeep={matchKeep}
        onPersist={vi.fn().mockResolvedValue(undefined)}
      />,
    );
    expect(screen.getByText("Automatic")).toBeInTheDocument();
    expect(screen.getByRole("spinbutton", { name: /for-trade count/i })).toHaveValue(2);
  });

  it("calls onPersist when increasing from automatic", async () => {
    const user = userEvent.setup();
    const onPersist = vi.fn().mockResolvedValue(undefined);
    render(
      <TradeQuantityStepper
        entry={{ id: "doc-1", skuId: "LT24-ELS-01-DUN", quantity: 2, tradeFlag: null }}
        matchKeep={matchKeep}
        onPersist={onPersist}
      />,
    );
    await user.click(screen.getByRole("button", { name: /increase for-trade count/i }));
    expect(onPersist).toHaveBeenCalledWith(
      expect.objectContaining({ tradeQuantity: 2, reset: false }),
    );
  });

  it("shows reset control for custom values", () => {
    render(
      <TradeQuantityStepper
        entry={{ id: "doc-1", skuId: "LT24-ELS-01-DUN", quantity: 3, tradeQuantity: 1 }}
        matchKeep={matchKeep}
        onPersist={vi.fn().mockResolvedValue(undefined)}
      />,
    );
    expect(screen.getByText("Custom")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /reset to automatic/i })).toBeInTheDocument();
  });

  it("shows ISO prompt before saving a positive count on ISO items", async () => {
    const user = userEvent.setup();
    const onPersist = vi.fn().mockResolvedValue(undefined);
    render(
      <TradeQuantityStepper
        entry={{
          id: "doc-1",
          skuId: "LT24-ELS-01-DUN",
          quantity: 2,
          tradeFlag: "iso",
          tradeQuantity: 0,
        }}
        matchKeep={matchKeep}
        onPersist={onPersist}
      />,
    );
    await user.click(screen.getByRole("button", { name: /increase for-trade count/i }));
    expect(onPersist).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("confirms ISO removal and persists", async () => {
    const user = userEvent.setup();
    const onPersist = vi.fn().mockResolvedValue(undefined);
    render(
      <TradeQuantityStepper
        entry={{
          id: "doc-1",
          skuId: "LT24-ELS-01-DUN",
          quantity: 2,
          tradeFlag: "iso",
          tradeQuantity: 0,
        }}
        matchKeep={matchKeep}
        onPersist={onPersist}
      />,
    );
    await user.click(screen.getByRole("button", { name: /increase for-trade count/i }));
    await user.click(screen.getByRole("button", { name: /remove iso and save/i }));
    expect(onPersist).toHaveBeenCalledWith(
      expect.objectContaining({ tradeQuantity: 1, removeIso: true }),
    );
  });

  it("renders a dash when owned quantity is zero", () => {
    render(
      <TradeQuantityStepper
        entry={{ id: "doc-1", skuId: "LT24-ELS-01-DUN", quantity: 0 }}
        matchKeep={matchKeep}
        onPersist={vi.fn()}
      />,
    );
    expect(screen.getByText("—")).toBeInTheDocument();
  });

  it("decreases count and resets to automatic", async () => {
    const user = userEvent.setup();
    const onPersist = vi.fn().mockResolvedValue(undefined);
    render(
      <TradeQuantityStepper
        entry={{ id: "doc-1", skuId: "LT24-ELS-01-DUN", quantity: 3, tradeQuantity: 2 }}
        matchKeep={matchKeep}
        onPersist={onPersist}
      />,
    );
    await user.click(screen.getByRole("button", { name: /decrease for-trade count/i }));
    expect(onPersist).toHaveBeenCalledWith(
      expect.objectContaining({ tradeQuantity: 1, reset: false }),
    );
    await user.click(screen.getByRole("button", { name: /reset to automatic/i }));
    expect(onPersist).toHaveBeenCalledWith(expect.objectContaining({ reset: true }));
  });

  it("shows concurrent-edit copy when persist fails", async () => {
    const user = userEvent.setup();
    const onPersist = vi.fn().mockRejectedValue(new CollectionEntryChangedError());
    render(
      <TradeQuantityStepper
        entry={{ id: "doc-1", skuId: "LT24-ELS-01-DUN", quantity: 2, tradeFlag: null }}
        matchKeep={matchKeep}
        onPersist={onPersist}
      />,
    );
    await user.click(screen.getByRole("button", { name: /increase for-trade count/i }));
    expect(await screen.findByText(/this item changed/i)).toBeInTheDocument();
  });

  it("commits typed values on blur", async () => {
    const user = userEvent.setup();
    const onPersist = vi.fn().mockResolvedValue(undefined);
    render(
      <TradeQuantityStepper
        entry={{ id: "doc-1", skuId: "LT24-ELS-01-DUN", quantity: 3, tradeFlag: null }}
        matchKeep={matchKeep}
        onPersist={onPersist}
      />,
    );
    const input = screen.getByRole("spinbutton", { name: /for-trade count/i });
    await user.clear(input);
    await user.type(input, "1");
    await user.tab();
    expect(onPersist).toHaveBeenCalledWith(
      expect.objectContaining({ tradeQuantity: 1, reset: false }),
    );
  });

  it("sends sku-group quantity in expected snapshot for duplicate docs", async () => {
    const user = userEvent.setup();
    const onPersist = vi.fn().mockResolvedValue(undefined);
    render(
      <TradeQuantityStepper
        entry={{ id: "row-a", skuId: "LT24-ELS-01-DUN", quantity: 1, tradeFlag: null }}
        skuEntries={[
          { id: "row-a", skuId: "LT24-ELS-01-DUN", quantity: 1 },
          { id: "row-b", skuId: "LT24-ELS-01-DUN", quantity: 2, tradeQuantity: 1 },
        ]}
        matchKeep={matchKeep}
        onPersist={onPersist}
      />,
    );
    await user.click(screen.getByRole("button", { name: /increase for-trade count/i }));
    expect(onPersist).toHaveBeenCalledWith(
      expect.objectContaining({
        expected: expect.objectContaining({ quantity: 3, explicitTradeQuantity: 1 }),
      }),
    );
  });

  it("resets explicit counts using the sku-group expected snapshot", async () => {
    const user = userEvent.setup();
    const onPersist = vi.fn().mockResolvedValue(undefined);
    render(
      <TradeQuantityStepper
        entry={{ id: "row-a", skuId: "LT24-ELS-01-DUN", quantity: 1 }}
        skuEntries={[
          { id: "row-a", skuId: "LT24-ELS-01-DUN", quantity: 1 },
          { id: "row-b", skuId: "LT24-ELS-01-DUN", quantity: 2, tradeQuantity: 1 },
        ]}
        matchKeep={matchKeep}
        onPersist={onPersist}
      />,
    );
    await user.click(screen.getByRole("button", { name: /reset to automatic/i }));
    expect(onPersist).toHaveBeenCalledWith(
      expect.objectContaining({
        reset: true,
        expected: expect.objectContaining({ quantity: 3, explicitTradeQuantity: 1 }),
      }),
    );
  });

  it("shows generic errors when persist fails unexpectedly", async () => {
    const user = userEvent.setup();
    const onPersist = vi.fn().mockRejectedValue(new Error("Network down"));
    render(
      <TradeQuantityStepper
        entry={{ id: "doc-1", skuId: "LT24-ELS-01-DUN", quantity: 2, tradeFlag: null }}
        matchKeep={matchKeep}
        onPersist={onPersist}
      />,
    );
    await user.click(screen.getByRole("button", { name: /increase for-trade count/i }));
    expect(await screen.findByText(/network down/i)).toBeInTheDocument();
  });
});
