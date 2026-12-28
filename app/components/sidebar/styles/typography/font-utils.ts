import type { GoogleFontMetadata } from "@/lib/google-fonts";

export const DEFAULT_FONT_WEIGHTS = [100, 200, 300, 400, 500, 600, 700, 800, 900];

const fontWeightsCache = new Map<string, number[]>();

export function getFontWeights(variants: string[]) {
  const weights = variants
    .filter((variant) => !variant.includes("italic"))
    .map((variant) => (variant === "regular" ? 400 : Number(variant)))
    .filter((weight) => Number.isFinite(weight))
    .sort((a, b) => a - b);

  return weights.length ? weights : [400];
}

export function rememberFontWeights(font: GoogleFontMetadata) {
  const weights = getFontWeights(font.variants);
  fontWeightsCache.set(font.family, weights);
  return weights;
}

export function getCachedFontWeights(family: string) {
  return fontWeightsCache.get(family);
}

export async function loadFontWeights(family: string, signal: AbortSignal) {
  const cached = fontWeightsCache.get(family);
  if (cached) return cached;

  const params = new URLSearchParams({ q: family });
  const response = await fetch(`/api/fonts?${params}`, { signal });
  if (!response.ok) return null;
  const result: unknown = await response.json();
  if (
    typeof result !== "object" ||
    result === null ||
    !Array.isArray((result as { fonts?: unknown }).fonts)
  ) {
    return null;
  }
  const font = (result as { fonts: GoogleFontMetadata[] }).fonts.find(
    (item) => item?.family === family && Array.isArray(item.variants),
  );
  return font ? rememberFontWeights(font) : null;
}
