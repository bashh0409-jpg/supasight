export const CANVAS_IMAGE_MAX_SIZE = 10 * 1024 * 1024;
export const CANVAS_VIDEO_MAX_SIZE = 50 * 1024 * 1024;

export const CANVAS_IMAGE_EXTENSIONS = {
  "image/avif": "avif",
  "image/gif": "gif",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
} as const;

export type CanvasMediaMimeType = keyof typeof CANVAS_IMAGE_EXTENSIONS;

export function isCanvasMediaMimeType(
  value: unknown,
): value is CanvasMediaMimeType {
  return (
    typeof value === "string" &&
    Object.prototype.hasOwnProperty.call(CANVAS_IMAGE_EXTENSIONS, value)
  );
}

export function getCanvasMediaMaxSize(mimeType: CanvasMediaMimeType) {
  return mimeType.startsWith("video/")
    ? CANVAS_VIDEO_MAX_SIZE
    : CANVAS_IMAGE_MAX_SIZE;
}
