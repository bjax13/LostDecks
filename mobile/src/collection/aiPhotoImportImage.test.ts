import { callableImagesPayload } from "./aiPhotoImportImage";

jest.mock("expo-image-manipulator", () => ({
  manipulateAsync: jest.fn(),
  SaveFormat: { JPEG: "jpeg" },
}));

describe("callableImagesPayload", () => {
  it("maps prepared photos to callable shape", () => {
    const payload = callableImagesPayload([
      { mimeType: "image/jpeg", dataBase64: "abc", byteLength: 3 },
    ]);
    expect(payload).toEqual([{ mimeType: "image/jpeg", dataBase64: "abc" }]);
  });
});
