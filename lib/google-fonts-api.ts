import { cacheLife } from "next/cache";
import {
  parseGoogleFontsResponse,
  type GoogleFontMetadata,
} from "./google-fonts";

const GOOGLE_FONTS_API_URL = "https://www.googleapis.com/webfonts/v1/webfonts";
const CATALOG_TIMEOUT_MS = 10_000;

export class GoogleFontsCatalogError extends Error {
  constructor(
    readonly kind: "upstream" | "invalid-response",
    readonly upstreamStatus?: number,
  ) {
    super(
      kind === "upstream"
        ? "Google Fonts catalog request failed."
        : "Google Fonts returned invalid catalog data.",
    );
    this.name = "GoogleFontsCatalogError";
  }
}

export async function getGoogleFontsCatalog(
  apiKey: string,
): Promise<GoogleFontMetadata[]> {
  "use cache";
  cacheLife("days");

  const url = new URL(GOOGLE_FONTS_API_URL);
  url.searchParams.set("key", apiKey);
  url.searchParams.set("sort", "popularity");

  const response = await fetch(url, {
    signal: AbortSignal.timeout(CATALOG_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new GoogleFontsCatalogError("upstream", response.status);
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new GoogleFontsCatalogError("invalid-response");
  }

  try {
    return parseGoogleFontsResponse(payload);
  } catch {
    throw new GoogleFontsCatalogError("invalid-response");
  }
}
