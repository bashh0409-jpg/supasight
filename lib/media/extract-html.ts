import {
  enlargeMediaUrl,
  fileNameFromUrl,
  guessKindFromUrl,
} from "./enlarge";
import type { ResolvedMediaItem } from "./types";

function decodeHtmlEntities(value: string) {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

function uniqueItems(items: ResolvedMediaItem[]) {
  const seen = new Set<string>();
  const unique: ResolvedMediaItem[] = [];
  for (const item of items) {
    const key = item.url.split("?")[0];
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(item);
  }
  return unique;
}

function toItem(url: string, kind?: ResolvedMediaItem["kind"]): ResolvedMediaItem | null {
  if (!/^https?:\/\//i.test(url)) return null;
  const resolvedKind = kind ?? guessKindFromUrl(url);
  const enlarged = enlargeMediaUrl(url, resolvedKind === "gif" ? "image" : resolvedKind);
  return {
    url: enlarged,
    kind: resolvedKind,
    fileName: fileNameFromUrl(enlarged),
  };
}

export function extractMetaMedia(html: string): ResolvedMediaItem[] {
  const items: ResolvedMediaItem[] = [];
  const metaPatterns = [
    /<meta[^>]+property=["']og:image(?::secure_url)?["'][^>]+content=["']([^"']+)["']/gi,
    /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image(?::secure_url)?["']/gi,
    /<meta[^>]+name=["']twitter:image(?::src)?["'][^>]+content=["']([^"']+)["']/gi,
    /<meta[^>]+content=["']([^"']+)["'][^>]+name=["']twitter:image(?::src)?["']/gi,
    /<meta[^>]+property=["']og:video(?::secure_url|url)?["'][^>]+content=["']([^"']+)["']/gi,
    /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:video(?::secure_url|url)?["']/gi,
    /<link[^>]+rel=["']image_src["'][^>]+href=["']([^"']+)["']/gi,
  ];

  for (const pattern of metaPatterns) {
    for (const match of html.matchAll(pattern)) {
      const raw = decodeHtmlEntities(match[1] ?? "").trim();
      const item = toItem(raw);
      if (item) items.push(item);
    }
  }

  return uniqueItems(items);
}

export function extractJsonLdImages(html: string): ResolvedMediaItem[] {
  const items: ResolvedMediaItem[] = [];
  const scriptPattern =
    /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;

  for (const match of html.matchAll(scriptPattern)) {
    const raw = match[1]?.trim();
    if (!raw) continue;
    try {
      const data: unknown = JSON.parse(raw);
      collectImageUrls(data, items);
    } catch {
      // ignore invalid JSON-LD blocks
    }
  }

  return uniqueItems(items);
}

function collectImageUrls(value: unknown, items: ResolvedMediaItem[]) {
  if (typeof value === "string") {
    if (/^https?:\/\//i.test(value) && /\.(avif|gif|jpe?g|png|webp|mp4|webm)(\?|$)/i.test(value)) {
      const item = toItem(value);
      if (item) items.push(item);
    }
    return;
  }
  if (Array.isArray(value)) {
    for (const entry of value) collectImageUrls(entry, items);
    return;
  }
  if (typeof value !== "object" || value === null) return;

  const record = value as Record<string, unknown>;
  for (const key of ["image", "thumbnailUrl", "contentUrl", "url", "photo"]) {
    if (key in record) collectImageUrls(record[key], items);
  }
  if ("@graph" in record) collectImageUrls(record["@graph"], items);
}

export function extractNextData(html: string): unknown | null {
  const match = html.match(
    /<script[^>]+id=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i,
  );
  if (!match?.[1]) return null;
  try {
    return JSON.parse(match[1]);
  } catch {
    return null;
  }
}

export function extractEmbeddedJson(html: string, marker: string): unknown | null {
  const index = html.indexOf(marker);
  if (index === -1) return null;

  const start = html.indexOf("{", index);
  if (start === -1) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < html.length; i += 1) {
    const char = html[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (char === "\\") {
        escaped = true;
      } else if (char === '"') {
        inString = false;
      }
      continue;
    }
    if (char === '"') {
      inString = true;
      continue;
    }
    if (char === "{") depth += 1;
    if (char === "}") {
      depth -= 1;
      if (depth === 0) {
        try {
          return JSON.parse(html.slice(start, i + 1));
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

export function collectHttpsUrls(value: unknown, into: string[] = []) {
  if (typeof value === "string") {
    if (/^https:\/\//i.test(value)) into.push(value);
    return into;
  }
  if (Array.isArray(value)) {
    for (const entry of value) collectHttpsUrls(entry, into);
    return into;
  }
  if (typeof value === "object" && value !== null) {
    for (const entry of Object.values(value)) collectHttpsUrls(entry, into);
  }
  return into;
}

export function itemsFromUrls(
  urls: string[],
  kind?: ResolvedMediaItem["kind"],
): ResolvedMediaItem[] {
  const items: ResolvedMediaItem[] = [];
  for (const url of urls) {
    const item = toItem(url, kind);
    if (item) items.push(item);
  }
  return uniqueItems(items);
}
