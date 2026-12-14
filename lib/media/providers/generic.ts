import {
  extractJsonLdImages,
  extractMetaMedia,
  itemsFromUrls,
} from "../extract-html";
import { fetchHtml } from "../safe-fetch";
import type { ResolvedMediaItem } from "../types";
import { MediaResolveError } from "../types";

export async function resolveGenericPage(
  url: URL,
  signal?: AbortSignal,
): Promise<ResolvedMediaItem[]> {
  const { html } = await fetchHtml(url, signal);
  const items = [
    ...extractMetaMedia(html),
    ...extractJsonLdImages(html),
  ];

  if (items.length === 0) {
    throw new MediaResolveError(
      "Could not find downloadable media on that page.",
      422,
    );
  }

  return items;
}

export async function resolveMetaImages(
  url: URL,
  signal?: AbortSignal,
): Promise<ResolvedMediaItem[]> {
  const { html } = await fetchHtml(url, signal);
  const items = extractMetaMedia(html);
  if (items.length === 0) {
    throw new MediaResolveError(
      "Could not find images on that page. Try dragging the picture onto the canvas.",
      422,
    );
  }
  return items;
}

export function resolveDirectUrl(url: URL): ResolvedMediaItem[] {
  return itemsFromUrls([url.href]);
}
