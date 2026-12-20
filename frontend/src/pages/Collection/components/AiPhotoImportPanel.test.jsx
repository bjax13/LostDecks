import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AiPhotoImportPanel from "./AiPhotoImportPanel.jsx";

const analyzeMock = vi.fn();
const applyBulkMock = vi.fn();
const captureEventMock = vi.fn();
const preparePhotoMock = vi.fn();
const isEnabledMock = vi.fn(() => true);

vi.mock("../../../analytics/posthog.js", () => ({
  captureEvent: (...args) => captureEventMock(...args),
  isAiPhotoImportEnabled: () => isEnabledMock(),
}));

vi.mock("../utils/analyzeCollectionPhotos.js", () => ({
  analyzeCollectionPhotos: (...args) => analyzeMock(...args),
}));

vi.mock("../utils/bulkImport.js", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    applyBulkCollectionUpdate: (...args) => applyBulkMock(...args),
  };
});

vi.mock("../utils/aiPhotoImportImage.js", () => ({
  preparePhotoForAiImport: (...args) => preparePhotoMock(...args),
}));

describe("AiPhotoImportPanel", () => {
  beforeEach(() => {
    analyzeMock.mockReset();
    applyBulkMock.mockReset();
    captureEventMock.mockReset();
    preparePhotoMock.mockReset();
    isEnabledMock.mockReturnValue(true);
    preparePhotoMock.mockResolvedValue({
      mimeType: "image/jpeg",
      dataBase64: "abc",
      byteLength: 3,
    });
    analyzeMock.mockResolvedValue({
      extractions: [
        {
          name: "Elsecaller",
          printedId: "LT24-ELS-01-DUN",
          kind: "card",
          confidence: 0.9,
        },
      ],
      meta: { estimatedCostUsd: 0.002, imageCount: 1, itemCount: 1 },
    });
    applyBulkMock.mockResolvedValue({ created: 1, updated: 0, deleted: 0, issues: [] });
  });

  it("does not render when feature flag is off", () => {
    isEnabledMock.mockReturnValue(false);
    const { container } = render(
      <AiPhotoImportPanel ownerUid="user-1" existingEntries={[]} disabled={false} />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("runs analyze, shows review rows, and confirms via bulk import", async () => {
    const user = userEvent.setup();
    render(<AiPhotoImportPanel ownerUid="user-1" existingEntries={[]} disabled={false} />);

    const file = new File(["pixels"], "card.jpg", { type: "image/jpeg" });
    const input = document.querySelector('input[type="file"]');
    expect(input).toBeTruthy();
    await user.upload(input, file);

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: /review matches/i })).toBeInTheDocument();
    });

    expect(analyzeMock).toHaveBeenCalledWith([{ mimeType: "image/jpeg", dataBase64: "abc" }]);
    expect(captureEventMock).toHaveBeenCalledWith(
      "ai_photo_import_photos_sent",
      expect.any(Object),
    );

    await user.click(screen.getByRole("button", { name: /confirm import/i }));

    await waitFor(() => {
      expect(applyBulkMock).toHaveBeenCalledWith(
        expect.objectContaining({
          ownerUid: "user-1",
          allowPins: true,
          rows: [expect.objectContaining({ skuId: "LT24-ELS-01-DUN", quantity: "1" })],
        }),
      );
    });
    expect(captureEventMock).toHaveBeenCalledWith(
      "ai_photo_import_items_confirmed",
      expect.any(Object),
    );
  });

  it("merges duplicate SKUs before calling bulk import", async () => {
    analyzeMock.mockResolvedValue({
      extractions: [
        { name: "Card A", printedId: "LT24-ELS-01-DUN", kind: "card", confidence: 0.9 },
        { name: "Card A again", printedId: "LT24-ELS-01-DUN", kind: "card", confidence: 0.8 },
      ],
      meta: { estimatedCostUsd: 0.004, imageCount: 1, itemCount: 2 },
    });
    const user = userEvent.setup();
    render(<AiPhotoImportPanel ownerUid="user-1" existingEntries={[]} disabled={false} />);

    const file = new File(["pixels"], "card.jpg", { type: "image/jpeg" });
    await user.upload(document.querySelector('input[type="file"]'), file);
    await waitFor(() => expect(screen.getByRole("heading", { name: /review matches/i })));

    await user.click(screen.getByRole("button", { name: /confirm import/i }));
    await waitFor(() => expect(applyBulkMock).toHaveBeenCalled());
    expect(applyBulkMock.mock.calls[0][0].rows).toEqual([
      expect.objectContaining({ skuId: "LT24-ELS-01-DUN", quantity: "2" }),
    ]);
  });

  it("preserves edited review when a second analyze fails", async () => {
    analyzeMock.mockResolvedValueOnce({
      extractions: [
        {
          name: "Elsecaller",
          printedId: "LT24-ELS-01-DUN",
          kind: "card",
          confidence: 0.9,
        },
        {
          name: "Lopen",
          printedId: "LT24-LOP-02-FOIL",
          kind: "card",
          confidence: 0.85,
        },
      ],
      meta: { estimatedCostUsd: 0.004, imageCount: 1, itemCount: 2 },
    });

    const user = userEvent.setup();
    render(<AiPhotoImportPanel ownerUid="user-1" existingEntries={[]} disabled={false} />);
    const uploadInput = document.querySelector('input[type="file"]');

    await user.upload(uploadInput, new File(["pixels"], "card.jpg", { type: "image/jpeg" }));
    await waitFor(() => expect(screen.getByRole("heading", { name: /review matches/i })));

    const elsecallerQty = screen.getByLabelText(/quantity for elsecaller/i);
    await user.tripleClick(elsecallerQty);
    await user.keyboard("3");
    await waitFor(() => expect(screen.getByDisplayValue("3")).toBeInTheDocument());
    const removeButtons = screen.getAllByRole("button", { name: /^remove$/i });
    await user.click(removeButtons[1]);

    let analyzeReject;
    analyzeMock.mockImplementationOnce(
      () =>
        new Promise((_, reject) => {
          analyzeReject = reject;
        }),
    );
    const uploadPromise = user.upload(
      uploadInput,
      new File(["pixels"], "retry.jpg", { type: "image/jpeg" }),
    );

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /confirm import/i })).toBeDisabled();
      expect(screen.getByLabelText(/quantity for elsecaller/i)).toBeDisabled();
    });

    analyzeReject(new Error("network down"));
    await uploadPromise;

    await waitFor(() => {
      expect(screen.getByText(/network down/i)).toBeInTheDocument();
      expect(screen.getByDisplayValue("3")).toBeInTheDocument();
      expect(screen.getAllByRole("button", { name: /^remove$/i })).toHaveLength(1);
      expect(screen.queryByLabelText(/quantity for lopen/i)).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: /confirm import/i })).toBeEnabled();
    });
  });

  it("clears the unchanged-review alert when the last row is removed", async () => {
    const user = userEvent.setup();
    render(<AiPhotoImportPanel ownerUid="user-1" existingEntries={[]} disabled={false} />);
    const uploadInput = document.querySelector('input[type="file"]');

    await user.upload(uploadInput, new File(["pixels"], "card.jpg", { type: "image/jpeg" }));
    await waitFor(() => expect(screen.getByRole("heading", { name: /review matches/i })));

    analyzeMock.mockResolvedValueOnce({
      extractions: [],
      meta: { estimatedCostUsd: 0.001, imageCount: 1, itemCount: 0 },
    });
    await user.upload(uploadInput, new File(["pixels"], "empty.jpg", { type: "image/jpeg" }));
    await waitFor(() =>
      expect(screen.getByText(/current review is unchanged/i)).toBeInTheDocument(),
    );

    await user.click(screen.getByRole("button", { name: /^remove$/i }));
    await waitFor(() => {
      expect(screen.queryByText(/current review is unchanged/i)).not.toBeInTheDocument();
      expect(screen.queryByRole("heading", { name: /review matches/i })).not.toBeInTheDocument();
    });
  });

  it("replaces the draft when a follow-up analyze finds new items", async () => {
    const user = userEvent.setup();
    render(<AiPhotoImportPanel ownerUid="user-1" existingEntries={[]} disabled={false} />);
    const uploadInput = document.querySelector('input[type="file"]');

    await user.upload(uploadInput, new File(["pixels"], "card.jpg", { type: "image/jpeg" }));
    await waitFor(() =>
      expect(screen.getByLabelText(/quantity for elsecaller/i)).toBeInTheDocument(),
    );

    analyzeMock.mockResolvedValueOnce({
      extractions: [
        { name: "Lopen", printedId: "LT24-LOP-02-FOIL", kind: "card", confidence: 0.85 },
        { name: "Lopen pin", printedId: "LT24-LOP-02-FOIL", kind: "card", confidence: 0.8 },
      ],
      meta: { estimatedCostUsd: 0.004, imageCount: 1, itemCount: 2 },
    });
    await user.upload(uploadInput, new File(["pixels"], "new.jpg", { type: "image/jpeg" }));

    await waitFor(() => {
      expect(screen.queryByLabelText(/quantity for elsecaller/i)).not.toBeInTheDocument();
      expect(screen.getAllByRole("button", { name: /^remove$/i })).toHaveLength(2);
    });
    expect(screen.getByLabelText(/^quantity for lopen$/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/quantity for lopen pin/i)).toBeInTheDocument();
  });

  it("locks upload and row controls while confirm is in flight", async () => {
    let resolveBulk;
    applyBulkMock.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveBulk = resolve;
        }),
    );

    const user = userEvent.setup();
    render(<AiPhotoImportPanel ownerUid="user-1" existingEntries={[]} disabled={false} />);
    const uploadInput = document.querySelector('input[type="file"]');
    await user.upload(uploadInput, new File(["pixels"], "card.jpg", { type: "image/jpeg" }));
    await waitFor(() => expect(screen.getByRole("heading", { name: /review matches/i })));

    const confirmPromise = user.click(screen.getByRole("button", { name: /confirm import/i }));
    await waitFor(() => {
      expect(uploadInput).toBeDisabled();
      expect(screen.getByLabelText(/quantity for elsecaller/i)).toBeDisabled();
      expect(screen.getByRole("button", { name: /^remove$/i })).toBeDisabled();
      expect(screen.getByRole("button", { name: /importing/i })).toBeDisabled();
    });

    resolveBulk({ created: 1, updated: 0, deleted: 0, issues: [] });
    await confirmPromise;
    await waitFor(() => expect(screen.getByText(/ai import complete/i)).toBeInTheDocument());
  });

  it("keeps prior draft when a follow-up analyze finds no items", async () => {
    const user = userEvent.setup();
    render(<AiPhotoImportPanel ownerUid="user-1" existingEntries={[]} disabled={false} />);
    const uploadInput = document.querySelector('input[type="file"]');

    await user.upload(uploadInput, new File(["pixels"], "card.jpg", { type: "image/jpeg" }));
    await waitFor(() => expect(screen.getByRole("heading", { name: /review matches/i })));

    analyzeMock.mockResolvedValueOnce({
      extractions: [],
      meta: { estimatedCostUsd: 0.001, imageCount: 1, itemCount: 0 },
    });
    await user.upload(uploadInput, new File(["pixels"], "empty.jpg", { type: "image/jpeg" }));

    await waitFor(() => {
      expect(screen.getByText(/current review is unchanged/i)).toBeInTheDocument();
    });
    expect(screen.getByRole("heading", { name: /review matches/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/quantity for elsecaller/i)).toBeInTheDocument();
  });

  it("keeps import issue highlights when a follow-up analyze fails", async () => {
    applyBulkMock.mockResolvedValueOnce({
      created: 0,
      updated: 0,
      deleted: 0,
      issues: [{ line: 1, message: "Quantity 1000 exceeds the maximum of 999." }],
    });

    const user = userEvent.setup();
    render(<AiPhotoImportPanel ownerUid="user-1" existingEntries={[]} disabled={false} />);
    const uploadInput = document.querySelector('input[type="file"]');
    await user.upload(uploadInput, new File(["pixels"], "card.jpg", { type: "image/jpeg" }));
    await waitFor(() => expect(screen.getByRole("heading", { name: /review matches/i })));

    const quantityInput = screen.getByLabelText(/quantity for elsecaller/i);
    await user.clear(quantityInput);
    await user.type(quantityInput, "1000");
    await user.click(screen.getByRole("button", { name: /confirm import/i }));
    await waitFor(() => expect(screen.getByText(/exceeds the maximum/i)).toBeInTheDocument());

    analyzeMock.mockRejectedValueOnce(new Error("offline"));
    await user.upload(uploadInput, new File(["pixels"], "retry.jpg", { type: "image/jpeg" }));
    await waitFor(() => expect(screen.getByText(/offline/i)).toBeInTheDocument());
    expect(screen.getByText(/exceeds the maximum/i)).toBeInTheDocument();
  });

  it("keeps review rows visible when bulk import returns issues", async () => {
    applyBulkMock.mockResolvedValue({
      created: 0,
      updated: 0,
      deleted: 0,
      issues: [{ line: 1, message: "Quantity 1000 exceeds the maximum of 999." }],
    });

    const user = userEvent.setup();
    render(<AiPhotoImportPanel ownerUid="user-1" existingEntries={[]} disabled={false} />);
    const uploadInput = document.querySelector('input[type="file"]');
    expect(uploadInput).toBeTruthy();
    await user.upload(uploadInput, new File(["pixels"], "card.jpg", { type: "image/jpeg" }));
    await waitFor(() => expect(screen.getByRole("heading", { name: /review matches/i })));
    const quantityInput = screen.getByLabelText(/quantity for elsecaller/i);
    await user.clear(quantityInput);
    await user.type(quantityInput, "1000");
    await user.click(screen.getByRole("button", { name: /confirm import/i }));

    await waitFor(() => {
      expect(screen.getByText(/some rows could not be imported/i)).toBeInTheDocument();
      expect(screen.getByText(/exceeds the maximum/i)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /confirm import/i })).toBeInTheDocument();
    });
    expect(screen.getByRole("heading", { name: /review matches/i })).toBeInTheDocument();
    expect(captureEventMock).not.toHaveBeenCalledWith(
      "ai_photo_import_items_confirmed",
      expect.any(Object),
    );
  });
});
