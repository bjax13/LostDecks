import { SITE_URL } from "../brand";

export const PIN_IMAGE_SIZES = [96, 320, 800] as const;

const PIN_ID_RE = /^PIN-([A-Z0-9]{2,6})-\d{2,3}$/;

export function pinImageVersion(image: unknown): number {
  if (typeof image !== "number" || !Number.isInteger(image) || image <= 0) {
    return 0;
  }
  return image;
}

export function pinImageUrl(pinId: string, size: number, version: unknown): string | null {
  const resolved = pinImageVersion(version);
  if (
    !PIN_ID_RE.test(pinId) ||
    !PIN_IMAGE_SIZES.includes(size as (typeof PIN_IMAGE_SIZES)[number])
  ) {
    return null;
  }
  if (resolved <= 0) return null;
  return `${SITE_URL}/pin-images/${pinId}-${size}.webp?v=${resolved}`;
}

export function pinSetCode(pinId: string): string {
  const match = PIN_ID_RE.exec(pinId);
  return match ? match[1] : "";
}

export function pinImageHue(setCode: string): number {
  let hash = 0;
  for (let i = 0; i < setCode.length; i += 1) {
    hash = (hash + setCode.charCodeAt(i) * (i + 3)) % 120;
  }
  return 200 + hash;
}
