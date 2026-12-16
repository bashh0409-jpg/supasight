export type GoogleFontMetadata = {
  family: string;
  category: string;
  variants: string[];
  subsets: string[];
};

export type FontCatalogQuery = {
  search: string;
};

export type FontCatalogQueryResult =
  | { ok: true; query: FontCatalogQuery }
  | { ok: false; error: string };

const MAX_SEARCH_LENGTH = 100;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

export function parseGoogleFontsResponse(value: unknown): GoogleFontMetadata[] {
  if (!isRecord(value) || !Array.isArray(value.items)) {
    throw new Error("Google Fonts returned an invalid catalog.");
  }

  const fonts: GoogleFontMetadata[] = [];
  const seenFamilies = new Set<string>();

  for (const item of value.items) {
    if (
      !isRecord(item) ||
      typeof item.family !== "string" ||
      !item.family.trim() ||
      typeof item.category !== "string" ||
      !isStringArray(item.variants) ||
      !isStringArray(item.subsets)
    ) {
      continue;
    }

    const family = item.family.trim();
    const normalizedFamily = family.toLocaleLowerCase("en-US");
    if (seenFamilies.has(normalizedFamily)) continue;
    seenFamilies.add(normalizedFamily);

    fonts.push({
      family,
      category: item.category,
      variants: item.variants,
      subsets: item.subsets,
    });
  }

  return fonts;
}

export function parseFontCatalogQuery(
  searchParams: URLSearchParams,
): FontCatalogQueryResult {
  const rawSearch = searchParams.get("q") ?? "";
  if (rawSearch.length > MAX_SEARCH_LENGTH) {
    return { ok: false, error: "Search text must be 100 characters or fewer." };
  }

  return {
    ok: true,
    query: { search: rawSearch.trim() },
  };
}

export function searchGoogleFonts(
  fonts: GoogleFontMetadata[],
  query: FontCatalogQuery,
): GoogleFontMetadata[] {
  const normalizedSearch = query.search.toLocaleLowerCase("en-US");
  return normalizedSearch
    ? fonts.filter((font) =>
        font.family.toLocaleLowerCase("en-US").includes(normalizedSearch),
      )
    : fonts;
}
