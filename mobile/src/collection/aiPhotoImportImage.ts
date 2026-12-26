import * as ImageManipulator from "expo-image-manipulator";

const MAX_EDGE_PX = 1600;
const JPEG_QUALITY = 0.85;

export type PreparedAiPhoto = {
  mimeType: "image/jpeg";
  dataBase64: string;
  byteLength: number;
};

/** Downscale a local image URI for the analyzeCollectionPhotos callable. */
export async function preparePhotoUriForAiImport(uri: string): Promise<PreparedAiPhoto> {
  const manipulated = await ImageManipulator.manipulateAsync(
    uri,
    [{ resize: { width: MAX_EDGE_PX, height: MAX_EDGE_PX } }],
    {
      compress: JPEG_QUALITY,
      format: ImageManipulator.SaveFormat.JPEG,
      base64: true,
    },
  );

  const dataBase64 = manipulated.base64;
  if (!dataBase64) {
    throw new Error("Could not encode the photo.");
  }

  const byteLength = Math.floor((dataBase64.length * 3) / 4);
  return {
    mimeType: "image/jpeg",
    dataBase64,
    byteLength,
  };
}

export function callableImagesPayload(photos: PreparedAiPhoto[]) {
  return photos.map((image) => ({
    mimeType: image.mimeType,
    dataBase64: image.dataBase64,
  }));
}
