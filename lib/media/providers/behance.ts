import {
  collectHttpsUrls,
  extractEmbeddedJson,
  extractMetaMedia,
  extractNextData,
  itemsFromUrls,
} from "../extract-html";
import { fetchHtml } from "../safe-fetch";
import type { ResolvedMediaItem } from "../types";
import { MediaResolveError } from "../types";

function filterBehanceMedia(urls: string[]) {
  return urls.filter((candidate) => {
    const lower = candidate.toLowerCase();
    if (lower.includes("behance.net") || lower.includes("adobesc.com")) {
      return (
        lower.includes("/project_modules/") ||
        lower.includes("/original/") ||
        lower.includes("/source/") ||
        lower.includes("/hd/") ||
        /\.(mp4|webm|gif|jpe?g|png|webp)(\?|$)/i.test(lower)
      );
    }
    return /\.(avif|gif|jpe?g|png|webp|mp4|webm)(\?|$)/i.test(lower);
  });
}

function preferLargestBehance(urls: string[]) {
  const ranked = [...urls].sort((a, b) => {
    const score = (value: string) => {
      if (value.includes("/source/")) return 5;
      if (value.includes("/original/")) return 4;
      if (value.includes("/fs/") || value.includes("/hd/")) return 3;
      if (value.includes("/max_1200/") || value.includes("/1400/")) return 2;
      if (value.includes("/disp/")) return 1;
      return 0;
    };
    return score(b) - score(a);
  });

  const seen = new Set<string>();
  const unique: string[] = [];
  for (const url of ranked) {
    const key = url
      .replace(/\/(source|original|fs|hd|disp|max_\d+|1400|404|808)\//g, "/")
      .split("?")[0];
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(url);
  }
  return unique;
}

export async function resolveBehance(
  url: URL,
  signal?: AbortSignal,
): Promise<ResolvedMediaItem[]> {
  const { html } = await fetchHtml(url, signal);
  const nextData = extractNextData(html);
  const embedded =
    extractEmbeddedJson(html, "window.beconfig") ??
    extractEmbeddedJson(html, '"project_modules"') ??
    nextData;

  const fromJson = filterBehanceMedia(collectHttpsUrls(embedded ?? {}));
  const fromHtml = [
    ...html.matchAll(
      /https:\/\/[^"'\\\s]+(?:behance\.net|adobesc\.com)\/[^"'\\\s]+/gi,
    ),
  ].map((match) =>
    match[0]
      .replace(/\\u002F/g, "/")
      .replace(/\\\//g, "/")
      .replace(/\\/g, ""),
  );

  const combined = preferLargestBehance(
    filterBehanceMedia([...fromJson, ...fromHtml]),
  );
  const items = itemsFromUrls(combined);
  if (items.length > 0) return items;

  const meta = extractMetaMedia(html);
  if (meta.length > 0) return meta;

  throw new MediaResolveError(
    "Could not extract images from this Behance project.",
    422,
  );
}
