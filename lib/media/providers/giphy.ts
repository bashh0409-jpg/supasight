import {
  collectHttpsUrls,
  extractMetaMedia,
  extractNextData,
  itemsFromUrls,
} from "../extract-html";
import { enlargeMediaUrl } from "../enlarge";
import { fetchHtml } from "../safe-fetch";
import type { ResolvedMediaItem } from "../types";
import { MediaResolveError } from "../types";

export async function resolveGiphy(
  url: URL,
  signal?: AbortSignal,
): Promise<ResolvedMediaItem[]> {
  if (url.hostname.includes("giphy.com") && /\/media\//.test(url.pathname)) {
    return itemsFromUrls([enlargeMediaUrl(url.href, "image")], "gif");
  }

  const { html } = await fetchHtml(url, signal);
  const nextData = extractNextData(html);
  const urls = collectHttpsUrls(nextData ?? {}).filter((candidate) => {
    const lower = candidate.toLowerCase();
    return (
      lower.includes("giphy.com") &&
      (lower.includes("/original") ||
        lower.includes("giphy.gif") ||
        lower.includes("giphy.mp4") ||
        lower.endsWith(".gif") ||
        lower.endsWith(".mp4") ||
        lower.endsWith(".webp"))
    );
  });

  const items = itemsFromUrls(urls);
  if (items.length > 0) return items;

  const meta = extractMetaMedia(html);
  if (meta.length > 0) return meta;

  throw new MediaResolveError("Could not extract media from this Giphy link.", 422);
}
