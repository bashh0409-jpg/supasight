export type MediaPlatformId =
  | "pinterest"
  | "instagram"
  | "behance"
  | "x"
  | "linkedin"
  | "threads"
  | "facebook"
  | "reddit"
  | "giphy"
  | "deviantart"
  | "flickr"
  | "tumblr"
  | "awwwards"
  | "pexels"
  | "dribbble"
  | "unsplash"
  | "artstation"
  | "arena"
  | "direct"
  | "unknown";

export type MediaPlatform = {
  id: MediaPlatformId;
  label: string;
  /** Sites that block automated imports — user must drag the image itself. */
  refusesApps: boolean;
  /** Prefer a Cobalt instance when configured. */
  prefersCobalt: boolean;
};

const REFUSE_MESSAGE =
  "blocks app imports. Drag the picture itself onto the canvas.";

export function hostnameOf(url: URL) {
  return url.hostname.toLowerCase().replace(/^www\./, "");
}

function matchesHost(host: string, root: string) {
  return host === root || host.endsWith(`.${root}`);
}

export function detectMediaPlatform(url: URL): MediaPlatform {
  const host = hostnameOf(url);

  if (host === "pin.it" || /(^|\.)pinterest\./.test(host)) {
    return {
      id: "pinterest",
      label: "Pinterest",
      refusesApps: false,
      prefersCobalt: true,
    };
  }
  if (matchesHost(host, "instagram.com")) {
    return {
      id: "instagram",
      label: "Instagram",
      refusesApps: false,
      prefersCobalt: true,
    };
  }
  if (matchesHost(host, "behance.net")) {
    return {
      id: "behance",
      label: "Behance",
      refusesApps: false,
      prefersCobalt: false,
    };
  }
  if (
    host === "x.com" ||
    matchesHost(host, "twitter.com") ||
    matchesHost(host, "t.co")
  ) {
    return {
      id: "x",
      label: "X",
      refusesApps: false,
      prefersCobalt: true,
    };
  }
  if (matchesHost(host, "linkedin.com")) {
    return {
      id: "linkedin",
      label: "LinkedIn",
      refusesApps: false,
      prefersCobalt: false,
    };
  }
  if (matchesHost(host, "threads.net")) {
    return {
      id: "threads",
      label: "Threads",
      refusesApps: false,
      prefersCobalt: true,
    };
  }
  if (
    matchesHost(host, "facebook.com") ||
    matchesHost(host, "fb.watch") ||
    matchesHost(host, "fb.com")
  ) {
    return {
      id: "facebook",
      label: "Facebook",
      refusesApps: false,
      prefersCobalt: true,
    };
  }
  if (matchesHost(host, "reddit.com") || host === "redd.it") {
    return {
      id: "reddit",
      label: "Reddit",
      refusesApps: false,
      prefersCobalt: true,
    };
  }
  if (matchesHost(host, "giphy.com") || matchesHost(host, "gph.is")) {
    return {
      id: "giphy",
      label: "Giphy",
      refusesApps: false,
      prefersCobalt: false,
    };
  }
  if (matchesHost(host, "deviantart.com") || host === "fav.me") {
    return {
      id: "deviantart",
      label: "DeviantArt",
      refusesApps: false,
      prefersCobalt: false,
    };
  }
  if (matchesHost(host, "flickr.com") || matchesHost(host, "staticflickr.com")) {
    return {
      id: "flickr",
      label: "Flickr",
      refusesApps: false,
      prefersCobalt: false,
    };
  }
  if (matchesHost(host, "tumblr.com") || host.endsWith(".tumblr.com")) {
    return {
      id: "tumblr",
      label: "Tumblr",
      refusesApps: false,
      prefersCobalt: true,
    };
  }
  if (matchesHost(host, "awwwards.com")) {
    return {
      id: "awwwards",
      label: "Awwwards",
      refusesApps: false,
      prefersCobalt: false,
    };
  }
  if (matchesHost(host, "pexels.com") || matchesHost(host, "images.pexels.com")) {
    return {
      id: "pexels",
      label: "Pexels",
      refusesApps: false,
      prefersCobalt: false,
    };
  }
  if (matchesHost(host, "dribbble.com") || matchesHost(host, "cdn.dribbble.com")) {
    return {
      id: "dribbble",
      label: "Dribbble",
      refusesApps: !matchesHost(host, "cdn.dribbble.com"),
      prefersCobalt: false,
    };
  }
  if (
    matchesHost(host, "unsplash.com") ||
    matchesHost(host, "images.unsplash.com") ||
    matchesHost(host, "plus.unsplash.com")
  ) {
    return {
      id: "unsplash",
      label: "Unsplash",
      refusesApps: !matchesHost(host, "images.unsplash.com"),
      prefersCobalt: false,
    };
  }
  if (
    matchesHost(host, "artstation.com") ||
    matchesHost(host, "cdna.artstation.com") ||
    matchesHost(host, "cdnb.artstation.com")
  ) {
    const isCdn =
      matchesHost(host, "cdna.artstation.com") ||
      matchesHost(host, "cdnb.artstation.com");
    return {
      id: "artstation",
      label: "ArtStation",
      refusesApps: !isCdn,
      prefersCobalt: false,
    };
  }
  if (matchesHost(host, "are.na") || matchesHost(host, "images.are.na")) {
    return {
      id: "arena",
      label: "Are.na",
      refusesApps: !matchesHost(host, "images.are.na"),
      prefersCobalt: false,
    };
  }

  return {
    id: "unknown",
    label: "Link",
    refusesApps: false,
    prefersCobalt: false,
  };
}

export function refuseAppsMessage(platform: MediaPlatform) {
  return `${platform.label} ${REFUSE_MESSAGE}`;
}

const DIRECT_MEDIA_HOSTS = [
  "i.pinimg.com",
  "pinimg.com",
  "images.unsplash.com",
  "cdn.dribbble.com",
  "images.pexels.com",
  "media.giphy.com",
  "i.giphy.com",
  "media0.giphy.com",
  "media1.giphy.com",
  "media2.giphy.com",
  "media3.giphy.com",
  "media4.giphy.com",
  "live.staticflickr.com",
  "farm1.staticflickr.com",
  "farm2.staticflickr.com",
  "farm3.staticflickr.com",
  "farm4.staticflickr.com",
  "farm5.staticflickr.com",
  "farm6.staticflickr.com",
  "farm8.staticflickr.com",
  "farm9.staticflickr.com",
  "images.are.na",
  "cdna.artstation.com",
  "cdnb.artstation.com",
  "pbs.twimg.com",
  "video.twimg.com",
  "i.redd.it",
  "preview.redd.it",
  "i.imgur.com",
  "media.tumblr.com",
  "64.media.tumblr.com",
  "scontent.cdninstagram.com",
  "instagram.fna.fbcdn.net",
];

const MEDIA_EXTENSIONS = new Set([
  "avif",
  "gif",
  "jpeg",
  "jpg",
  "png",
  "webp",
  "mp4",
  "webm",
  "mov",
  "m4v",
]);

export function isDirectMediaUrl(url: URL) {
  const host = hostnameOf(url);
  if (DIRECT_MEDIA_HOSTS.some((candidate) => matchesHost(host, candidate))) {
    return true;
  }

  const fileName = url.pathname.split("/").filter(Boolean).pop() ?? "";
  const extension = fileName.split(".").pop()?.toLowerCase() ?? "";
  return MEDIA_EXTENSIONS.has(extension);
}

const PAGE_IMPORT_PLATFORM_IDS = new Set<MediaPlatformId>([
  "pinterest",
  "instagram",
  "behance",
  "x",
  "linkedin",
  "threads",
  "facebook",
  "reddit",
  "giphy",
  "deviantart",
  "flickr",
  "tumblr",
  "awwwards",
  "pexels",
]);

/** Page URLs we resolve into one or more media files (not CDN drag targets). */
export function isSupportedImportPlatform(platform: MediaPlatform) {
  return !platform.refusesApps && PAGE_IMPORT_PLATFORM_IDS.has(platform.id);
}
