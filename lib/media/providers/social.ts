import { isCobaltConfigured, resolveWithCobalt } from "../cobalt";
import { extractMetaMedia } from "../extract-html";
import { fetchHtml } from "../safe-fetch";
import type { ResolvedMediaItem } from "../types";
import { MediaResolveError } from "../types";

async function resolveSocial(
  url: URL,
  label: string,
  signal?: AbortSignal,
): Promise<ResolvedMediaItem[]> {
  if (isCobaltConfigured()) {
    return resolveWithCobalt(url, signal);
  }

  try {
    const { html } = await fetchHtml(url, signal);
    const meta = extractMetaMedia(html);
    if (meta.length > 0) return meta;
  } catch {
    // fall through to setup guidance
  }

  throw new MediaResolveError(
    `${label} needs a Cobalt instance for reliable imports. Set COBALT_API_URL in .env.local, or drag the media onto the canvas.`,
    501,
  );
}

export function resolveInstagram(url: URL, signal?: AbortSignal) {
  return resolveSocial(url, "Instagram", signal);
}

export function resolveX(url: URL, signal?: AbortSignal) {
  return resolveSocial(url, "X", signal);
}

export function resolveFacebook(url: URL, signal?: AbortSignal) {
  return resolveSocial(url, "Facebook", signal);
}

export function resolveThreads(url: URL, signal?: AbortSignal) {
  return resolveSocial(url, "Threads", signal);
}

export function resolveReddit(url: URL, signal?: AbortSignal) {
  return resolveSocial(url, "Reddit", signal);
}

export function resolveTumblr(url: URL, signal?: AbortSignal) {
  return resolveSocial(url, "Tumblr", signal);
}

export async function resolveLinkedIn(
  url: URL,
  signal?: AbortSignal,
): Promise<ResolvedMediaItem[]> {
  if (isCobaltConfigured()) {
    try {
      return await resolveWithCobalt(url, signal);
    } catch {
      // LinkedIn is often unsupported by Cobalt; try meta tags.
    }
  }

  const { html } = await fetchHtml(url, signal);
  const meta = extractMetaMedia(html);
  if (meta.length > 0) return meta;

  throw new MediaResolveError(
    "LinkedIn often blocks automated imports. Drag the picture onto the canvas instead.",
    422,
  );
}
