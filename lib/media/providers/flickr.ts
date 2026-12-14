import {
  extractMetaMedia,
  itemsFromUrls,
} from "../extract-html";
import { enlargeMediaUrl } from "../enlarge";
import { fetchHtml } from "../safe-fetch";
import type { ResolvedMediaItem } from "../types";
import { MediaResolveError } from "../types";

export async function resolveFlickr(
  url: URL,
  signal?: AbortSignal,
): Promise<ResolvedMediaItem[]> {
  if (url.hostname.includes("staticflickr.com")) {
    return itemsFromUrls([enlargeMediaUrl(url.href, "image")]);
  }

  const { html } = await fetchHtml(url, signal);

  const sizes = [
    ...html.matchAll(
      /https:\/\/live\.staticflickr\.com\/[^"'\\\s]+/gi,
    ),
  ].map((match) => match[0].replace(/\\/g, ""));

  const enlarged = sizes.map((candidate) => enlargeMediaUrl(candidate, "image"));
  const items = itemsFromUrls(enlarged);
  if (items.length > 0) return items;

  const meta = extractMetaMedia(html).map((item) => ({
    ...item,
    url: enlargeMediaUrl(item.url, "image"),
  }));
  if (meta.length > 0) return meta;

  throw new MediaResolveError("Could not extract photos from this Flickr page.", 422);
}
