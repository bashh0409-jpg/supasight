import type { MediaKind } from "./types";

/** Rewrite known CDN URLs to the largest publicly available variant. */
export function enlargeMediaUrl(raw: string, kind: MediaKind = "image"): string {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return raw;
  }

  const host = url.hostname.toLowerCase();

  // Pinterest pinimg size folders → originals
  if (host.includes("pinimg.com")) {
    url.pathname = url.pathname
      .replace(
        /\/(236x|474x|564x|736x|1200x|originals)\//,
        kind === "video" ? "/videos/" : "/originals/",
      )
      .replace(/\/\d+x\d*\//, "/originals/");
    return url.href;
  }

  // Unsplash — request full quality when a direct image was dragged in
  if (host.includes("images.unsplash.com")) {
    url.searchParams.set("q", "100");
    if (!url.searchParams.has("w") && !url.searchParams.has("h")) {
      url.searchParams.set("w", "4096");
    } else {
      const width = Number(url.searchParams.get("w") ?? "0");
      if (width > 0 && width < 4096) url.searchParams.set("w", "4096");
    }
    url.searchParams.delete("fm");
    return url.href;
  }

  // Pexels — bump auto-compressing query params
  if (host.includes("images.pexels.com")) {
    url.searchParams.delete("h");
    url.searchParams.delete("w");
    url.searchParams.set("auto", "compress");
    url.searchParams.set("cs", "tinysrgb");
    url.searchParams.set("dpr", "2");
    url.searchParams.set("fit", "max");
    url.searchParams.set("w", "4096");
    return url.href;
  }

  // Flickr static — promote size suffix toward original
  if (host.includes("staticflickr.com")) {
    url.pathname = url.pathname.replace(
      /_([sqtmnzcbo]|k|h|b)(\.[a-z]+)$/i,
      "_o$2",
    );
    return url.href;
  }

  // Tumblr — strip size suffix like _640
  if (host.includes("media.tumblr.com")) {
    url.pathname = url.pathname.replace(/_\d+(\.[a-z]+)$/i, "_1280$1");
    return url.href;
  }

  // Twitter/X media
  if (host.includes("twimg.com") && kind === "image") {
    url.searchParams.set("name", "orig");
    url.searchParams.set("format", url.searchParams.get("format") ?? "jpg");
    return url.href;
  }

  // ArtStation CDN — prefer large / 4k when present in path
  if (host.includes("artstation.com")) {
    url.pathname = url.pathname
      .replace("/smaller_square/", "/large/")
      .replace("/small/", "/large/")
      .replace("/medium/", "/large/")
      .replace("/large/", "/4k/");
    return url.href;
  }

  // Dribbble CDN
  if (host.includes("cdn.dribbble.com")) {
    url.pathname = url.pathname.replace(/\/resize\/\d+x\d+\//, "/");
    url.searchParams.delete("resize");
    return url.href;
  }

  // Reddit previews → try i.redd.it style when possible
  if (host === "preview.redd.it") {
    url.hostname = "i.redd.it";
    url.search = "";
    return url.href;
  }

  // Giphy — prefer original render
  if (host.includes("giphy.com")) {
    url.pathname = url.pathname
      .replace("/200.gif", "/giphy.gif")
      .replace("/200w.gif", "/giphy.gif")
      .replace("/giphy-downsized.gif", "/giphy.gif")
      .replace("/giphy-preview.gif", "/giphy.gif");
    return url.href;
  }

  return url.href;
}

export function guessKindFromUrl(url: string): MediaKind {
  const lower = url.toLowerCase();
  if (/\.(mp4|webm|mov|m4v)(\?|$)/.test(lower)) return "video";
  if (/\.gif(\?|$)/.test(lower)) return "gif";
  return "image";
}

export function fileNameFromUrl(url: string, fallback = "imported-media") {
  try {
    const parsed = new URL(url);
    const last = parsed.pathname.split("/").filter(Boolean).pop();
    if (!last) return fallback;
    return decodeURIComponent(last).replace(/[^\w.\-()+ ]+/g, "_").slice(0, 180);
  } catch {
    return fallback;
  }
}
