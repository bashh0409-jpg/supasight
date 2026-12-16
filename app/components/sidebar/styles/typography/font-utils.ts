export function getFontWeights(variants: string[]) {
  const weights = variants
    .filter((variant) => !variant.includes("italic"))
    .map((variant) => (variant === "regular" ? 400 : Number(variant)))
    .filter((weight) => Number.isFinite(weight))
    .sort((a, b) => a - b);

  return weights.length ? weights : [400];
}
