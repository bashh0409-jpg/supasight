import { isCobaltConfigured, resolveWithCobalt } from "../cobalt";
import {
  collectHttpsUrls,
  extractEmbeddedJson,
  extractMetaMedia,
  itemsFromUrls,
} from "../extract-html";
import { fetchHtml } from "../safe-fetch";
import type { ResolvedMediaItem } from "../types";
import { MediaResolveError } from "../types";

function pickPinterestUrls(urls: string[]) {
  return urls.filter((url) => {
    const lower = url.toLowerCase();
    return (
      lower.includes("pinimg.com") ||
      lower.includes("pinterest.com/videos") ||
      /\.(mp4|webm|gif|jpe?g|png|webp)(\?|$)/i.test(lower)
    );
  });
}

export async function resolvePinterest(
  url: URL,
  signal?: AbortSignal,
): Promise<ResolvedMediaItem[]> {
  if (isCobaltConfigured()) {
    try {
      return await resolveWithCobalt(url, signal);
    } catch {
      // fall through to native scrape
    }
  }

  const { finalUrl, html } = await fetchHtml(url, signal);
  const data =
    extractEmbeddedJson(html, "__PWS_DATA__") ??
    extractEmbeddedJson(html, '"pins"') ??
    null;

  const candidateUrls = data ? collectHttpsUrls(data) : [];
  const pinUrls = pickPinterestUrls(candidateUrls);
  const items = itemsFromUrls(pinUrls.length > 0 ? pinUrls : []);

  // Prefer originals / videos; drop tiny avatar-like assets
  const filtered = items.filter((item) => {
    const path = item.url.toLowerCase();
    return (
      !path.includes("/avatars/") &&
      !path.includes("/user/") &&
      !path.includes("75x75") &&
      !path.includes("140x140")
    );
  });

  if (filtered.length > 0) return filtered;

  const meta = extractMetaMedia(html);
  if (meta.length > 0) return meta;

  if (
    finalUrl.pathname.replace(/\/+$/, "") === "/login" ||
    finalUrl.searchParams.get("auth_gate") === "1"
  ) {
    throw new MediaResolveError(
      "Pinterest is requiring sign-in to access this pin. Try a publicly accessible pin, or upload the media directly.",
      422,
    );
  }

  throw new MediaResolveError(
    `Could not extract media from this Pinterest pin (${finalUrl.hostname}).`,
    422,
  );
}
