import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import * as ImagePicker from "expo-image-picker";
import React from "react";
import { AiPhotoImportPanel } from "./AiPhotoImportPanel";

const mockAnalyze = jest.fn();
const mockApplyBulk = jest.fn();
const mockCaptureEvent = jest.fn();
const mockPreparePhoto = jest.fn();
const mockIsEnabled = jest.fn(() => true);
const mockMatchExtractions = jest.fn();

jest.mock("@/src/analytics/posthog", () => ({
  captureEvent: (...args: unknown[]) => mockCaptureEvent(...args),
  isAiPhotoImportEnabled: () => mockIsEnabled(),
}));

jest.mock("@/src/collection/analyzeCollectionPhotos", () => ({
  analyzeCollectionPhotos: (...args: unknown[]) => mockAnalyze(...args),
}));

jest.mock("@/src/collection/aiPhotoImportImage", () => ({
  preparePhotoUriForAiImport: (...args: unknown[]) => mockPreparePhoto(...args),
  callableImagesPayload: (photos: { mimeType: string; dataBase64: string }[]) =>
    photos.map((photo) => ({
      mimeType: photo.mimeType,
      dataBase64: photo.dataBase64,
    })),
}));

jest.mock("@/src/collection/aiPhotoImportMatcher", () => ({
  matchExtractionsToCatalog: (...args: unknown[]) => mockMatchExtractions(...args),
}));

jest.mock("@/src/collection/bulkImport", () => ({
  applyBulkCollectionUpdate: (...args: unknown[]) => mockApplyBulk(...args),
  isPinSkuId: (skuId: string) => /^PIN-/i.test(skuId),
}));

jest.mock("expo-image-picker", () => ({
  requestCameraPermissionsAsync: jest.fn(),
  requestMediaLibraryPermissionsAsync: jest.fn(),
  launchCameraAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
}));

describe("AiPhotoImportPanel", () => {
  beforeEach(() => {
    mockAnalyze.mockReset();
    mockApplyBulk.mockReset();
    mockCaptureEvent.mockReset();
    mockPreparePhoto.mockReset();
    mockIsEnabled.mockReturnValue(true);
    mockMatchExtractions.mockReturnValue([
      {
        skuId: "LT24-ELS-01-DUN",
        matchConfidence: 0.9,
        candidates: [{ skuId: "LT24-ELS-01-DUN", score: 0.9, reason: "printed-id" }],
        extraction: { name: "Elsecaller", confidence: 0.9 },
      },
    ]);
    mockPreparePhoto.mockResolvedValue({
      mimeType: "image/jpeg",
      dataBase64: "abc",
      byteLength: 3,
    });
    mockAnalyze.mockResolvedValue({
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
    mockApplyBulk.mockResolvedValue({ created: 1, updated: 0, deleted: 0, issues: [] });
    (ImagePicker.requestMediaLibraryPermissionsAsync as jest.Mock).mockResolvedValue({
      granted: true,
    });
    (ImagePicker.launchImageLibraryAsync as jest.Mock).mockResolvedValue({
      canceled: false,
      assets: [{ uri: "file:///photo.jpg" }],
    });
  });

  it("does not render import actions when feature flag is off", async () => {
    mockIsEnabled.mockReturnValue(false);
    await render(<AiPhotoImportPanel ownerUid="user-1" existingEntries={[]} />);
    expect(screen.getByText(/not available right now/i)).toBeTruthy();
    expect(screen.queryByTestId("ai-photo-import-library")).toBeNull();
  });

  it("runs analyze after library pick and confirms via bulk import", async () => {
    await render(<AiPhotoImportPanel ownerUid="user-1" existingEntries={[]} />);
    fireEvent.press(screen.getByTestId("ai-photo-import-library"));

    await waitFor(() => {
      expect(screen.getByTestId("ai-photo-import-confirm")).toBeTruthy();
    });

    expect(mockAnalyze).toHaveBeenCalledWith([{ mimeType: "image/jpeg", dataBase64: "abc" }]);
    expect(mockCaptureEvent).toHaveBeenCalledWith(
      "ai_photo_import_photos_sent",
      expect.any(Object),
    );

    fireEvent.press(screen.getByTestId("ai-photo-import-confirm"));

    await waitFor(() => {
      expect(mockApplyBulk).toHaveBeenCalledWith(
        expect.objectContaining({
          ownerUid: "user-1",
          allowPins: true,
          rows: [expect.objectContaining({ skuId: "LT24-ELS-01-DUN", quantity: "1" })],
        }),
      );
    });
    expect(mockCaptureEvent).toHaveBeenCalledWith(
      "ai_photo_import_items_confirmed",
      expect.any(Object),
    );
    expect(screen.getByText(/AI import complete/i)).toBeTruthy();
  });

  it("shows permission error when library access is denied", async () => {
    (ImagePicker.requestMediaLibraryPermissionsAsync as jest.Mock).mockResolvedValue({
      granted: false,
    });
    await render(<AiPhotoImportPanel ownerUid="user-1" existingEntries={[]} />);
    fireEvent.press(screen.getByTestId("ai-photo-import-library"));
    await waitFor(() => {
      expect(screen.getByText(/Photo library access is required/i)).toBeTruthy();
    });
    expect(mockAnalyze).not.toHaveBeenCalled();
  });

  it("keeps review visible when bulk import returns issues", async () => {
    mockApplyBulk.mockResolvedValue({
      created: 0,
      updated: 0,
      deleted: 0,
      issues: [{ line: 1, message: "Quantity 1000 exceeds the maximum of 999." }],
    });

    await render(<AiPhotoImportPanel ownerUid="user-1" existingEntries={[]} />);
    fireEvent.press(screen.getByTestId("ai-photo-import-library"));
    await waitFor(() => {
      expect(screen.getByTestId("ai-photo-import-confirm")).toBeTruthy();
    });

    fireEvent.press(screen.getByTestId("ai-photo-import-confirm"));

    await waitFor(() => {
      expect(screen.getByText(/Some rows could not be imported/i)).toBeTruthy();
      expect(screen.getAllByText(/exceeds the maximum/i).length).toBeGreaterThan(0);
    });
    expect(mockCaptureEvent).not.toHaveBeenCalledWith(
      "ai_photo_import_items_confirmed",
      expect.any(Object),
    );
  });
});
