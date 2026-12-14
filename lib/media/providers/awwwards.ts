import {
  collectHttpsUrls,
  extractMetaMedia,
  extractNextData,
  itemsFromUrls,
} from "../extract-html";
import { fetchHtml } from "../safe-fetch";
import type { ResolvedMediaItem } from "../types";
import { MediaResolveError } from "../types";

export async function resolveAwwwards(
  url: URL,
  signal?: AbortSignal,
): Promise<ResolvedMediaItem[]> {
  const { html } = await fetchHtml(url, signal);
  const nextData = extractNextData(html);
  const urls = collectHttpsUrls(nextData ?? {}).filter((candidate) => {
    const lower = candidate.toLowerCase();
    return (
      (lower.includes("awwwards.com") || lower.includes("cloudfront.net")) &&
      /\.(avif|gif|jpe?g|png|webp|mp4|webm)(\?|$)/i.test(lower)
    );
  });

  const fromHtml = [
    ...html.matchAll(
      /https:\/\/[^"'\\\s]+\.(?:avif|gif|jpe?g|png|webp|mp4|webm)(?:\?[^"'\\\s]*)?/gi,
    ),
  ]
    .map((match) => match[0])
    .filter(
      (candidate) =>
        candidate.includes("awwwards") || candidate.includes("cloudfront"),
    );

  const items = itemsFromUrls([...urls, ...fromHtml]);
  if (items.length > 0) return items;

  const meta = extractMetaMedia(html);
  if (meta.length > 0) return meta;

  throw new MediaResolveError(
    "Could not extract media from this Awwwards page.",
    422,
  );
}
