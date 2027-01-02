import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import FinishTradeList from "./FinishTradeList.jsx";

vi.mock("../../../components/InfoBubble.jsx", () => ({
  default: ({ children }) => <span>{children}</span>,
}));

vi.mock("../../Collectibles/components/AddToCollectionButton", () => ({
  formatFinishLabel: (finish) => {
    const lower = String(finish ?? "").toLowerCase();
    return `${lower.charAt(0).toUpperCase()}${lower.slice(1)}`;
  },
  default: ({ interactionDisabled }) => (
    <div
      data-testid="add-to-collection"
      data-interaction-disabled={String(Boolean(interactionDisabled))}
    />
  ),
}));

const setCollectionTradeFlag = vi.fn(() => new Promise(() => {}));
const setCollectionTradeQuantity = vi.fn(() => Promise.resolve());

vi.mock("../../Collectibles/hooks/useCollectionQuantityMutations", () => ({
  useCollectionQuantityMutations: () => ({ setCollectionTradeFlag, setCollectionTradeQuantity }),
}));

const CARD = {
  id: "LT24-ELS-01",
  category: "story",
  finishes: ["DUN"],
};

describe("FinishTradeList", () => {
  it("shows em dash qty and disables collection controls while loading", () => {
    render(<FinishTradeList card={CARD} entries={[]} loading ownedBySkuId={{}} />);

    expect(screen.getAllByText("—").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByTestId("add-to-collection")).toHaveAttribute(
      "data-interaction-disabled",
      "true",
    );
    expect(screen.getByRole("radio", { name: "None" })).toBeDisabled();
  });
});

describe("FinishTradeList – TradeStatusSwitch draft", () => {
  it("drops a pending UFT draft when quantity goes to 0", async () => {
    const user = userEvent.setup();

    const { rerender } = render(
      <FinishTradeList
        card={CARD}
        entries={[{ skuId: "LT24-ELS-01-DUN", quantity: 1, tradeFlag: null }]}
        loading={false}
        ownedBySkuId={{}}
      />,
    );

    const uft = screen.getByRole("radio", { name: "UFT" });
    await user.click(uft);
    expect(uft).toBeChecked();

    rerender(
      <FinishTradeList
        card={CARD}
        entries={[{ skuId: "LT24-ELS-01-DUN", quantity: 0, tradeFlag: null }]}
        loading={false}
        ownedBySkuId={{}}
      />,
    );

    expect(screen.getByRole("radio", { name: "None" })).toBeChecked();
    expect(uft).not.toBeChecked();
    expect(uft).toBeDisabled();
  });

  it("shows trade quantity stepper for owned finishes", async () => {
    const user = userEvent.setup();
    render(
      <FinishTradeList
        card={CARD}
        entries={[{ id: "doc-1", skuId: "LT24-ELS-01-DUN", quantity: 2, tradeFlag: null }]}
        loading={false}
        ownedBySkuId={{}}
      />,
    );
    expect(screen.getByRole("spinbutton", { name: /for-trade count/i })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /increase for-trade count/i }));
    expect(setCollectionTradeQuantity).toHaveBeenCalledWith(
      expect.objectContaining({
        tradeQuantity: 2,
        analytics: { source: "manual", surface: "detail" },
      }),
    );
  });

  it("prompts before ISO when an explicit for-trade count exists", async () => {
    const user = userEvent.setup();
    setCollectionTradeFlag.mockResolvedValue(undefined);
    render(
      <FinishTradeList
        card={CARD}
        entries={[
          { id: "doc-1", skuId: "LT24-ELS-01-DUN", quantity: 2, tradeQuantity: 2, tradeFlag: null },
        ]}
        loading={false}
        ownedBySkuId={{}}
      />,
    );
    await user.click(screen.getByRole("radio", { name: "ISO" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(setCollectionTradeFlag).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: /mark iso and save/i }));
    expect(setCollectionTradeFlag).toHaveBeenCalled();
  });

  it("surfaces save errors from trade status changes", async () => {
    const user = userEvent.setup();
    setCollectionTradeFlag.mockRejectedValueOnce(new Error("nope"));
    render(
      <FinishTradeList
        card={CARD}
        entries={[{ skuId: "LT24-ELS-01-DUN", quantity: 1, tradeFlag: null }]}
        loading={false}
        ownedBySkuId={{}}
      />,
    );
    await user.click(screen.getByRole("radio", { name: "ISO" }));
    expect(await screen.findByText(/couldn't save/i)).toBeInTheDocument();
  });
});
