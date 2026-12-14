import {
  extractMetaMedia,
  extractNextData,
  collectHttpsUrls,
  itemsFromUrls,
} from "../extract-html";
import { fetchHtml } from "../safe-fetch";
import type { ResolvedMediaItem } from "../types";
import { MediaResolveError } from "../types";

export async function resolveDeviantArt(
  url: URL,
  signal?: AbortSignal,
): Promise<ResolvedMediaItem[]> {
  const { html } = await fetchHtml(url, signal);
  const nextData = extractNextData(html);
  const urls = collectHttpsUrls(nextData ?? {}).filter((candidate) => {
    const lower = candidate.toLowerCase();
    return (
      (lower.includes("deviantart.net") || lower.includes("wixmp.com")) &&
      /\.(avif|gif|jpe?g|png|webp|mp4|webm)(\?|$)/i.test(lower)
    );
  });

  // Prefer fullview / originals over previews
  urls.sort((a, b) => {
    const score = (value: string) =>
      value.includes("fullview") || value.includes("original")
        ? 2
        : value.includes("preview")
          ? 0
          : 1;
    return score(b) - score(a);
  });

  const items = itemsFromUrls(urls);
  if (items.length > 0) return items;

  const meta = extractMetaMedia(html);
  if (meta.length > 0) return meta;

  throw new MediaResolveError(
    "Could not extract media from this DeviantArt page.",
    422,
  );
}
