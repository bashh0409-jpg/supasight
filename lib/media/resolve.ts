import {
  detectMediaPlatform,
  isDirectMediaUrl,
  isSupportedImportPlatform,
  refuseAppsMessage,
} from "./platforms";
import { resolveAwwwards } from "./providers/awwwards";
import { resolveBehance } from "./providers/behance";
import { resolveDeviantArt } from "./providers/deviantart";
import { resolveFlickr } from "./providers/flickr";
import { resolveGenericPage, resolveDirectUrl } from "./providers/generic";
import { resolveGiphy } from "./providers/giphy";
import { resolvePexels } from "./providers/pexels";
import { resolvePinterest } from "./providers/pinterest";
import {
  resolveFacebook,
  resolveInstagram,
  resolveLinkedIn,
  resolveReddit,
  resolveThreads,
  resolveTumblr,
  resolveX,
} from "./providers/social";
import { parseHttpsUrl } from "./safe-fetch";
import type { MediaResolveResult, ResolvedMediaItem } from "./types";
import { MediaResolveError } from "./types";

const MAX_ITEMS = 40;

function capItems(items: ResolvedMediaItem[]) {
  return items.slice(0, MAX_ITEMS);
}

export async function resolveMediaFromUrl(
  rawUrl: string,
  signal?: AbortSignal,
): Promise<MediaResolveResult> {
  const url = parseHttpsUrl(rawUrl);
  const platform = detectMediaPlatform(url);

  if (platform.refusesApps) {
    throw new MediaResolveError(refuseAppsMessage(platform), 422);
  }

  // Dragged CDN originals (Dribbble/Unsplash/ArtStation/Are.na/etc.) skip page resolvers.
  if (isDirectMediaUrl(url)) {
    const pathLooksLikePage =
      isSupportedImportPlatform(platform) &&
      !/\.(avif|gif|jpe?g|png|webp|mp4|webm|mov|m4v)(\?|$)/i.test(
        url.pathname,
      ) &&
      !url.hostname.includes("images.") &&
      !url.hostname.includes("cdn.") &&
      !url.hostname.includes("media.") &&
      !url.hostname.includes("pinimg.") &&
      !url.hostname.includes("staticflickr.") &&
      !url.hostname.includes("twimg.") &&
      !url.hostname.includes("redd.it");

    if (!pathLooksLikePage) {
      return {
        platform: "direct",
        sourceUrl: url.href,
        items: capItems(resolveDirectUrl(url)),
      };
    }
  }

  let items: ResolvedMediaItem[];

  switch (platform.id) {
    case "pinterest":
      items = await resolvePinterest(url, signal);
      break;
    case "instagram":
      items = await resolveInstagram(url, signal);
      break;
    case "behance":
      items = await resolveBehance(url, signal);
      break;
    case "x":
      items = await resolveX(url, signal);
      break;
    case "linkedin":
      items = await resolveLinkedIn(url, signal);
      break;
    case "threads":
      items = await resolveThreads(url, signal);
      break;
    case "facebook":
      items = await resolveFacebook(url, signal);
      break;
    case "reddit":
      items = await resolveReddit(url, signal);
      break;
    case "giphy":
      items = await resolveGiphy(url, signal);
      break;
    case "deviantart":
      items = await resolveDeviantArt(url, signal);
      break;
    case "flickr":
      items = await resolveFlickr(url, signal);
      break;
    case "tumblr":
      items = await resolveTumblr(url, signal);
      break;
    case "awwwards":
      items = await resolveAwwwards(url, signal);
      break;
    case "pexels":
      items = await resolvePexels(url, signal);
      break;
    default:
      if (isDirectMediaUrl(url)) {
        items = resolveDirectUrl(url);
      } else {
        items = await resolveGenericPage(url, signal);
      }
      break;
  }

  if (items.length === 0) {
    throw new MediaResolveError(
      "No downloadable media found at that URL.",
      422,
    );
  }

  return {
    platform: platform.id,
    sourceUrl: url.href,
    items: capItems(items),
  };
}

export { MediaResolveError, detectMediaPlatform, isDirectMediaUrl };
