export type MediaKind = "image" | "video" | "gif";

export type ResolvedMediaItem = {
  url: string;
  kind: MediaKind;
  fileName?: string;
};

export type MediaResolveResult = {
  platform: string;
  sourceUrl: string;
  items: ResolvedMediaItem[];
};

export class MediaResolveError extends Error {
  constructor(
    message: string,
    readonly status: number = 422,
  ) {
    super(message);
    this.name = "MediaResolveError";
  }
}
