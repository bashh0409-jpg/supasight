import {
  extractMetaMedia,
  extractNextData,
  collectHttpsUrls,
  itemsFromUrls,
} from "../extract-html";
import { enlargeMediaUrl } from "../enlarge";
import { fetchHtml } from "../safe-fetch";
import type { ResolvedMediaItem } from "../types";
import { MediaResolveError } from "../types";

export async function resolvePexels(
  url: URL,
  signal?: AbortSignal,
): Promise<ResolvedMediaItem[]> {
  if (url.hostname.includes("images.pexels.com")) {
    return itemsFromUrls([enlargeMediaUrl(url.href, "image")]);
  }

  const { html } = await fetchHtml(url, signal);
  const nextData = extractNextData(html);
  const urls = collectHttpsUrls(nextData ?? {}).filter((candidate) =>
    candidate.includes("images.pexels.com"),
  );

  const videoUrls = collectHttpsUrls(nextData ?? {}).filter((candidate) =>
    /\.mp4(\?|$)/i.test(candidate),
  );

  const items = [
    ...itemsFromUrls(urls, "image"),
    ...itemsFromUrls(videoUrls, "video"),
  ];
  if (items.length > 0) return items;

  const meta = extractMetaMedia(html).map((item) => ({
    ...item,
    url: enlargeMediaUrl(item.url, item.kind === "video" ? "video" : "image"),
  }));
  if (meta.length > 0) return meta;

  throw new MediaResolveError("Could not extract media from this Pexels page.", 422);
}
