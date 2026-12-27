"use client";

import {
  SiArtstation,
  SiAwwwards,
  SiBehance,
  SiFigma,
  SiInstagram,
  SiPinterest,
  SiVimeo,
  SiYoutube,
} from "react-icons/si";
import { AiFillDribbbleCircle } from "react-icons/ai";

import { isDirectMediaUrl } from "../../lib/media/platforms";
import {
  CANVAS_IMAGE_EXTENSIONS,
  CANVAS_IMAGE_MAX_SIZE,
  CANVAS_VIDEO_MAX_SIZE,
  isCanvasMediaMimeType,
} from "../../lib/canvas-media";
import { createClient as createBrowserSupabaseClient } from "../../lib/supabase/client";
import { getSupabaseConfig } from "../../lib/supabase/config";
import { type CanvasShape, type CanvasResizeHandle } from "./canvas-model";

export type CanvasImportJobInput =
  | {
      kind: "files";
      label: string;
      files: File[];
      position: { x: number; y: number };
    }
  | {
      kind: "url";
      label: string;
      url: string;
      position: { x: number; y: number };
    };

export type CanvasImportJob = CanvasImportJobInput & {
  id: number;
  status: "queued" | "failed";
  error?: string;
};

export type CanvasContextMenu = {
  left: number;
  top: number;
  position: { x: number; y: number };
};

export function isProjectId(value: string | null): value is string {
  return Boolean(
    value &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value,
    ),
  );
}

export function isSupportedCanvasImageType(
  value: string,
): value is keyof typeof CANVAS_IMAGE_EXTENSIONS {
  return isCanvasMediaMimeType(value);
}

export function isCanvasImageUrl(url: URL) {
  if (isDirectMediaUrl(url)) return true;
  const fileName = url.pathname.split("/").filter(Boolean).pop();
  const extension = fileName?.split(".").pop()?.toLowerCase();
  return (
    extension === "jpeg" ||
    Object.values(CANVAS_IMAGE_EXTENSIONS).some(
      (supportedExtension) => supportedExtension === extension,
    )
  );
}

export function isCanvasVideoType(mimeType: string) {
  return mimeType.startsWith("video/");
}

export function getCanvasVideoDimensions(
  file: File,
): Promise<{ width: number; height: number } | null> {
  if (!isCanvasVideoType(file.type)) return Promise.resolve(null);

  const objectUrl = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.preload = "metadata";

  return new Promise((resolve, reject) => {
    const cleanup = () => {
      video.onloadedmetadata = null;
      video.onerror = null;
      video.removeAttribute("src");
      video.load();
      URL.revokeObjectURL(objectUrl);
    };

    video.onloadedmetadata = () => {
      const { videoWidth: width, videoHeight: height } = video;
      cleanup();
      if (width <= 0 || height <= 0) {
        reject(new Error("Could not read the video's original dimensions."));
        return;
      }
      resolve({ width, height });
    };
    video.onerror = () => {
      cleanup();
      reject(new Error("Could not read the video's original dimensions."));
    };
    video.src = objectUrl;
  });
}

export function waitForVisibleCanvasMedia(
  canvasWorld: HTMLDivElement | null,
  canvasViewport: HTMLDivElement | null,
  onMediaError: () => void,
  onMediaProgress: (completed: number, total: number) => void,
): Promise<void> {
  if (!canvasWorld || !canvasViewport) {
    onMediaProgress(0, 0);
    return Promise.resolve();
  }

  const viewportBounds = canvasViewport.getBoundingClientRect();
  const visibleMedia = Array.from(
    canvasWorld.querySelectorAll<HTMLImageElement | HTMLVideoElement>(
      "img, video",
    ),
  ).filter((media) => {
    const bounds = media.getBoundingClientRect();
    if (bounds.width === 0 || bounds.height === 0) {
      return (
        bounds.left >= viewportBounds.left &&
        bounds.left <= viewportBounds.right &&
        bounds.top >= viewportBounds.top &&
        bounds.top <= viewportBounds.bottom
      );
    }

    return (
      bounds.right > viewportBounds.left &&
      bounds.left < viewportBounds.right &&
      bounds.bottom > viewportBounds.top &&
      bounds.top < viewportBounds.bottom
    );
  });

  const mediaReadyPromises = visibleMedia.map((media) => {
    if (media instanceof HTMLImageElement) {
      return new Promise<void>((resolve) => {
        if (media.complete) {
          if (media.naturalWidth === 0) onMediaError();
          resolve();
          return;
        }

        const cleanup = () => {
          media.removeEventListener("load", handleLoad);
          media.removeEventListener("error", handleError);
        };
        const handleLoad = () => {
          cleanup();
          resolve();
        };
        const handleError = () => {
          cleanup();
          onMediaError();
          resolve();
        };
        media.addEventListener("load", handleLoad);
        media.addEventListener("error", handleError);
        media.loading = "eager";
        if (media.complete) {
          cleanup();
          if (media.naturalWidth === 0) onMediaError();
          resolve();
        }
      }).then(async () => {
        if (media.naturalWidth > 0) {
          await media.decode().catch(() => onMediaError());
        }
      });
    }

    return new Promise<void>((resolve) => {
      if (media.error) {
        onMediaError();
        resolve();
        return;
      }

      if (media.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
        resolve();
        return;
      }

      const cleanup = () => {
        media.removeEventListener("loadeddata", handleReady);
        media.removeEventListener("error", handleError);
        media.removeEventListener("abort", handleAbort);
      };
      const handleReady = () => {
        cleanup();
        resolve();
      };
      const handleError = () => {
        cleanup();
        onMediaError();
        resolve();
      };
      const handleAbort = () => {
        cleanup();
        onMediaError();
        resolve();
      };
      media.addEventListener("loadeddata", handleReady);
      media.addEventListener("error", handleError);
      media.addEventListener("abort", handleAbort);
      media.preload = "auto";
      if (media.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) handleReady();
    });
  });

  if (visibleMedia.length === 0) onMediaProgress(0, 0);

  let completedMedia = 0;
  return Promise.all(
    mediaReadyPromises.map((promise) =>
      promise.then(() => {
        completedMedia += 1;
        onMediaProgress(completedMedia, visibleMedia.length);
      }),
    ),
  ).then(() => undefined);
}

export function getCanvasClipboardUrl(clipboardData: DataTransfer) {
  return getCanvasClipboardUrlFromContent(
    clipboardData.getData("text/plain"),
    clipboardData.getData("text/html"),
  );
}

function getCanvasClipboardUrlFromContent(plainText: string, html = "") {
  const plainUrl = getCanvasClipboardUrlFromText(plainText);
  if (plainUrl) return plainUrl;

  if (!html) return null;

  const href = new DOMParser()
    .parseFromString(html, "text/html")
    .querySelector("a[href]")
    ?.getAttribute("href");
  return href && /^https?:\/\//i.test(href) ? href : null;
}

export async function readCanvasClipboardUrl() {
  const clipboard = navigator.clipboard;
  if (!clipboard) throw new Error("Clipboard access is unavailable.");

  if (typeof clipboard.read === "function") {
    const items = await clipboard.read();
    for (const item of items) {
      const plainText = item.types.includes("text/plain")
        ? await (await item.getType("text/plain")).text()
        : "";
      const html = item.types.includes("text/html")
        ? await (await item.getType("text/html")).text()
        : "";
      const url = getCanvasClipboardUrlFromContent(plainText, html);
      if (url) return url;
    }
    return null;
  }

  return getCanvasClipboardUrlFromText(await clipboard.readText());
}

function getCanvasClipboardUrlFromText(value: string) {
  return value
    .match(/https?:\/\/[^\s"'<>]+/i)?.[0]
    ?.replace(/[),.;!?]+$/, "");
}

export function parseCanvasHttpsUrl(value: string) {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    throw new Error("Enter a valid HTTPS URL.");
  }

  if (
    url.protocol !== "https:" ||
    !url.hostname ||
    url.username ||
    url.password ||
    url.port ||
    url.href.length > 2048
  ) {
    throw new Error("Enter a valid HTTPS URL.");
  }

  return url;
}

export function getSafeCanvasLinkUrl(value: string) {
  try {
    return parseCanvasHttpsUrl(value).href;
  } catch {
    return null;
  }
}

export function getCanvasSiteBrandIcon(hostname: string) {
  const host = hostname.toLowerCase().replace(/^www\./, "");
  const iconClassName = "h-[18px] w-[18px] text-black";

  if (host === "behance.net" || host.endsWith(".behance.net")) {
    return <SiBehance aria-hidden="true" className={iconClassName} />;
  }
  if (
    host === "pin.it" ||
    /(^|\.)pinterest\.(?:com|[a-z]{2}|(?:co|com|net|org)\.[a-z]{2})$/.test(host)
  ) {
    return <SiPinterest aria-hidden="true" className={iconClassName} />;
  }
  if (host === "dribbble.com" || host.endsWith(".dribbble.com")) {
    return (
      <AiFillDribbbleCircle aria-hidden="true" className={iconClassName} />
    );
  }
  if (host === "instagram.com" || host.endsWith(".instagram.com")) {
    return <SiInstagram aria-hidden="true" className={iconClassName} />;
  }
  if (host === "figma.com" || host.endsWith(".figma.com")) {
    return <SiFigma aria-hidden="true" className={iconClassName} />;
  }
  if (host === "artstation.com" || host.endsWith(".artstation.com")) {
    return <SiArtstation aria-hidden="true" className={iconClassName} />;
  }
  if (host === "awwwards.com" || host.endsWith(".awwwards.com")) {
    return <SiAwwwards aria-hidden="true" className={iconClassName} />;
  }
  if (host === "vimeo.com" || host.endsWith(".vimeo.com")) {
    return <SiVimeo aria-hidden="true" className={iconClassName} />;
  }
  if (
    host === "youtube.com" ||
    host.endsWith(".youtube.com") ||
    host === "youtu.be"
  ) {
    return <SiYoutube aria-hidden="true" className={iconClassName} />;
  }

  return null;
}

function getCanvasImageFileName(url: URL) {
  const lastSegment = url.pathname.split("/").filter(Boolean).pop();
  if (!lastSegment) return "Imported image";

  let fileName = lastSegment;
  try {
    fileName = decodeURIComponent(lastSegment);
  } catch {
    fileName = lastSegment;
  }

  fileName = fileName.replace(/[\u0000-\u001f\u007f]/g, "").trim();
  return fileName ? fileName.slice(0, 255) : "Imported image";
}

export function getCanvasDuplicateWarning(
  duplicateCount: number,
  incompleteCheckCount: number,
) {
  const warnings: string[] = [];
  if (duplicateCount > 0) {
    warnings.push(
      `Found ${duplicateCount} possible duplicate ${
        duplicateCount === 1 ? "item" : "items"
      }; they were imported anyway.`,
    );
  }
  if (incompleteCheckCount > 0) {
    warnings.push(
      `Could not check ${incompleteCheckCount} ${
        incompleteCheckCount === 1 ? "item" : "items"
      } for duplicates.`,
    );
  }
  return warnings.length > 0 ? warnings.join(" ") : null;
}

export async function downloadCanvasImage(
  url: URL,
  projectId: string,
  preferredName?: string,
) {
  let response: Response;
  try {
    response = await fetch("/api/canvas-image-download", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId, url: url.href }),
    });
  } catch {
    throw new Error("Could not contact the image download service.");
  }

  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null);
    const message =
      typeof body === "object" &&
      body !== null &&
      "error" in body &&
      typeof body.error === "string"
        ? body.error
        : `Could not download that image (HTTP ${response.status}).`;
    throw new Error(message);
  }

  const mimeType = response.headers
    .get("content-type")
    ?.split(";")[0]
    .trim()
    .toLowerCase();
  if (!mimeType || !isSupportedCanvasImageType(mimeType)) {
    throw new Error("The download service returned unsupported media.");
  }

  const blob = await response.blob();
  const maxSize = isCanvasVideoType(mimeType)
    ? CANVAS_VIDEO_MAX_SIZE
    : CANVAS_IMAGE_MAX_SIZE;
  if (blob.size === 0 || blob.size > maxSize) {
    throw new Error(
      isCanvasVideoType(mimeType)
        ? "Videos must be between 1 byte and 50 MB."
        : "Images must be between 1 byte and 10 MB.",
    );
  }

  const previewUrl = URL.createObjectURL(blob);
  try {
    await new Promise<void>((resolve, reject) => {
      if (isCanvasVideoType(mimeType)) {
        const video = document.createElement("video");
        video.preload = "metadata";
        video.onloadedmetadata = () => resolve();
        video.onerror = () =>
          reject(new Error("That URL did not return a valid video."));
        video.src = previewUrl;
        return;
      }
      const image = new Image();
      image.onload = () => resolve();
      image.onerror = () =>
        reject(new Error("That URL did not return a valid image."));
      image.src = previewUrl;
    });
  } finally {
    URL.revokeObjectURL(previewUrl);
  }

  const fileName = preferredName?.trim() || getCanvasImageFileName(url);
  return new File([blob], fileName.slice(0, 255), { type: mimeType });
}

type ResolvedCanvasMediaItem = {
  url: string;
  kind: "image" | "video" | "gif";
  fileName?: string;
};

export async function resolveCanvasMedia(url: string, projectId: string) {
  let response: Response;
  try {
    response = await fetch("/api/media-resolve", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId, url }),
    });
  } catch {
    throw new Error("Could not contact the media resolver.");
  }

  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      typeof body === "object" &&
      body !== null &&
      "error" in body &&
      typeof body.error === "string"
        ? body.error
        : `Could not resolve that URL (HTTP ${response.status}).`;
    throw new Error(message);
  }

  if (
    typeof body !== "object" ||
    body === null ||
    !("items" in body) ||
    !Array.isArray(body.items)
  ) {
    throw new Error("The media resolver returned an invalid response.");
  }

  const items = body.items.filter((item): item is ResolvedCanvasMediaItem => {
    if (typeof item !== "object" || item === null) return false;
    const record = item as Record<string, unknown>;
    return (
      typeof record.url === "string" &&
      (record.kind === "image" ||
        record.kind === "video" ||
        record.kind === "gif")
    );
  });

  if (items.length === 0) {
    throw new Error("No downloadable media found at that URL.");
  }

  return items;
}

type CanvasMediaApiResponse = Record<string, unknown>;

export type CanvasMediaUpload = {
  storagePath: string;
  uploadUrl: string;
  signedUrl: string;
};

const CANVAS_MEDIA_READ_BATCH_SIZE = 100;
const CANVAS_MEDIA_UPLOAD_BATCH_SIZE = 50;
const CANVAS_MEDIA_DELETE_BATCH_SIZE = 100;
export const CANVAS_MEDIA_PARALLEL_TRANSFERS = 3;
export const DEFAULT_CANVAS_FOLDER_NAME = "Desktop";
export const CANVAS_LAYER_NAME_MAX_LENGTH = 80;

export function normalizeCanvasFolderName(value: unknown) {
  if (typeof value !== "string") return DEFAULT_CANVAS_FOLDER_NAME;
  return (
    value.trim().slice(0, CANVAS_LAYER_NAME_MAX_LENGTH) ||
    DEFAULT_CANVAS_FOLDER_NAME
  );
}

export function normalizeCanvasItemNames(value: unknown): Record<string, string> {
  if (!isRecord(value)) return {};

  const entries: [string, string][] = [];
  for (const [key, rawName] of Object.entries(value)) {
    if (!/^(image|shape):.+$/.test(key) || typeof rawName !== "string") {
      continue;
    }

    const name = rawName.trim().slice(0, CANVAS_LAYER_NAME_MAX_LENGTH);
    if (name) entries.push([key, name]);
  }
  return Object.fromEntries(entries);
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

async function requestCanvasMediaApi(
  body: Record<string, unknown>,
): Promise<CanvasMediaApiResponse> {
  const response = await fetch("/api/canvas-media", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const responseBody: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      isRecord(responseBody) && typeof responseBody.error === "string"
        ? responseBody.error
        : `Cloudflare media request failed (HTTP ${response.status}).`;
    throw new Error(message);
  }
  if (!isRecord(responseBody)) {
    throw new Error("Cloudflare returned an invalid media response.");
  }

  return responseBody;
}

function chunk<T>(items: T[], size: number) {
  const chunks: T[][] = [];
  for (let offset = 0; offset < items.length; offset += size) {
    chunks.push(items.slice(offset, offset + size));
  }
  return chunks;
}

// Signs upload URLs for up to 50 files per request, in the order given.
export async function getCanvasMediaUploads(
  projectId: string,
  files: { file: File; storagePath?: string }[],
): Promise<CanvasMediaUpload[]> {
  const uploads: unknown[] = [];
  for (const batch of chunk(files, CANVAS_MEDIA_UPLOAD_BATCH_SIZE)) {
    const result = await requestCanvasMediaApi({
      action: "upload",
      projectId,
      files: batch.map(({ file, storagePath }) => ({
        mimeType: file.type,
        fileSize: file.size,
        storagePath,
      })),
    });
    if (Array.isArray(result.uploads)) uploads.push(...result.uploads);
  }
  if (
    uploads.length !== files.length ||
    !uploads.every(
      (upload) =>
        isRecord(upload) &&
        typeof upload.storagePath === "string" &&
        typeof upload.uploadUrl === "string" &&
        typeof upload.signedUrl === "string",
    )
  ) {
    throw new Error("Cloudflare returned an incomplete upload response.");
  }

  return uploads as CanvasMediaUpload[];
}

// Runs task over items with at most `limit` running at once, keeping order.
export async function settleWithConcurrency<T, R>(
  items: T[],
  limit: number,
  task: (item: T) => Promise<R>,
): Promise<PromiseSettledResult<R>[]> {
  const results: PromiseSettledResult<R>[] = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const index = next++;
      try {
        results[index] = { status: "fulfilled", value: await task(items[index]) };
      } catch (reason) {
        results[index] = { status: "rejected", reason };
      }
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, worker),
  );
  return results;
}

export async function uploadCanvasMediaToR2(file: File, uploadUrl: string) {
  const response = await fetch(uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": file.type },
    body: file,
  });
  if (!response.ok) {
    throw new Error(
      `Could not upload the file to Cloudflare R2 (HTTP ${response.status}).`,
    );
  }
}

export async function getCanvasMediaReadUrls(
  projectId: string,
  storagePaths: string[],
) {
  const urls = new Map<string, string>();
  for (
    let offset = 0;
    offset < storagePaths.length;
    offset += CANVAS_MEDIA_READ_BATCH_SIZE
  ) {
    const batch = storagePaths.slice(
      offset,
      offset + CANVAS_MEDIA_READ_BATCH_SIZE,
    );
    const result = await requestCanvasMediaApi({
      action: "read",
      projectId,
      storagePaths: batch,
    });
    if (!Array.isArray(result.signedUrls)) {
      throw new Error("Cloudflare returned invalid image URLs.");
    }

    for (const entry of result.signedUrls) {
      if (
        isRecord(entry) &&
        typeof entry.storagePath === "string" &&
        typeof entry.url === "string"
      ) {
        urls.set(entry.storagePath, entry.url);
      }
    }
  }
  if (storagePaths.some((storagePath) => !urls.has(storagePath))) {
    throw new Error("Cloudflare did not return every image URL.");
  }

  return urls;
}

export async function downloadCanvasMediaFromR2(
  projectId: string,
  storagePath: string,
) {
  const urls = await getCanvasMediaReadUrls(projectId, [storagePath]);
  const url = urls.get(storagePath);
  if (!url) throw new Error("Could not prepare the image download.");

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(
      `Could not download the file from Cloudflare R2 (HTTP ${response.status}).`,
    );
  }
  return response.blob();
}

export type StoredCanvasMedia = {
  storagePath: string;
  storageProvider: "supabase" | "r2";
};

// Deletes stored files with at most one request per storage provider.
export async function removeCanvasMediaObjects(
  projectId: string,
  objects: StoredCanvasMedia[],
) {
  const pathsFor = (provider: StoredCanvasMedia["storageProvider"]) =>
    objects
      .filter((object) => object.storageProvider === provider)
      .map((object) => object.storagePath);
  const r2Paths = pathsFor("r2");
  const supabasePaths = pathsFor("supabase");

  await Promise.all([
    ...chunk(r2Paths, CANVAS_MEDIA_DELETE_BATCH_SIZE).map((storagePaths) =>
      requestCanvasMediaApi({ action: "delete", projectId, storagePaths }),
    ),
    supabasePaths.length > 0 &&
      createBrowserSupabaseClient()
        .storage.from(CANVAS_IMAGE_BUCKET)
        .remove(supabasePaths)
        .then(({ error }) => {
          if (error) throw error;
        }),
  ]);
}

export const CANVAS_STATE_CONFLICT_CODE = "PT409";
// Browsers cap the bodies of keepalive requests that are still in flight at 64 KB.
const CANVAS_STATE_KEEPALIVE_MAX_BYTES = 60_000;

type CanvasStateSaveParams = {
  target_project_id: string;
  expected_revision: number;
  next_shapes: CanvasShape[];
  next_item_order: string[];
  next_folder_name: string;
  next_item_names: Record<string, string>;
  next_pan_x: number;
  next_pan_y: number;
  next_zoom: number;
  next_grid_visible: boolean;
  next_grid_opacity: number;
  next_snap_to_grid: boolean;
};

// Saves the canvas state and returns its new revision. With an access token,
// sends a keepalive request directly so the save survives the tab closing.
export async function sendCanvasStateSave(
  params: CanvasStateSaveParams,
  keepaliveAccessToken: string | null,
): Promise<number> {
  const body = JSON.stringify(params);
  if (
    !keepaliveAccessToken ||
    new Blob([body]).size > CANVAS_STATE_KEEPALIVE_MAX_BYTES
  ) {
    const { data, error } = await createBrowserSupabaseClient().rpc(
      "save_project_canvas_state",
      params,
    );
    if (error) throw error;
    if (typeof data !== "number") {
      throw new Error("Supabase returned an invalid canvas revision.");
    }
    return data;
  }

  const { url, publishableKey } = getSupabaseConfig();
  const response = await fetch(`${url}/rest/v1/rpc/save_project_canvas_state`, {
    method: "POST",
    keepalive: true,
    headers: {
      apikey: publishableKey,
      Authorization: `Bearer ${keepaliveAccessToken}`,
      "Content-Type": "application/json",
    },
    body,
  });
  const result: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    throw isRecord(result)
      ? result
      : new Error(`Could not save this canvas (HTTP ${response.status}).`);
  }
  if (typeof result !== "number") {
    throw new Error("Supabase returned an invalid canvas revision.");
  }
  return result;
}

const CANVAS_MEDIA_SWEEP_INTERVAL_MS = 24 * 60 * 60 * 1000;
const CANVAS_MEDIA_SWEEP_STORAGE_KEY = "supasight-canvas-media-sweep";

// Asks the media route to delete this project's orphaned files at most once a
// day per browser. Failures only mean the sweep runs again later.
export function sweepOrphanedCanvasMedia(projectId: string) {
  const storageKey = `${CANVAS_MEDIA_SWEEP_STORAGE_KEY}:${projectId}`;
  try {
    const lastSweep = Number(window.localStorage.getItem(storageKey));
    if (Date.now() - lastSweep < CANVAS_MEDIA_SWEEP_INTERVAL_MS) return;
    window.localStorage.setItem(storageKey, String(Date.now()));
  } catch {
    return;
  }

  void requestCanvasMediaApi({ action: "sweep", projectId }).catch((error) => {
    console.error("Could not clean up orphaned canvas media:", error);
  });
}

export function getCanvasErrorDetails(error: unknown) {
  if (typeof error !== "object" || error === null) {
    return {
      code: "",
      message: error instanceof Error ? error.message : "",
    };
  }

  return {
    code: "code" in error && typeof error.code === "string" ? error.code : "",
    message:
      "message" in error && typeof error.message === "string"
        ? error.message
        : error instanceof Error
          ? error.message
          : "",
  };
}

export function getMissingCanvasImageColumns(error: unknown) {
  const { code, message } = getCanvasErrorDetails(error);
  if (!["42703", "PGRST204"].includes(code)) return [];
  const lowerMessage = message.toLowerCase();
  return ["source_url", "width", "height", "aspect_locked"].filter((column) =>
    lowerMessage.includes(column),
  );
}

export function getCanvasImageErrorMessage(error: unknown) {
  const { code, message } = getCanvasErrorDetails(error);

  if (code === "PGRST202") {
    return `Reliable undo is not set up. Run ${CANVAS_SAVE_MIGRATION} in your Supabase SQL Editor.`;
  }
  if (
    ["42703", "PGRST204"].includes(code) &&
    message.toLowerCase().includes("storage_provider")
  ) {
    return `Cloudflare media storage is not set up. Run ${CANVAS_MEDIA_R2_MIGRATION} in your Supabase SQL Editor.`;
  }
  if (
    ["42703", "PGRST204"].includes(code) &&
    message.toLowerCase().includes("source_url")
  ) {
    return `Link imports are not set up. Run ${CANVAS_IMAGE_SOURCES_MIGRATION} in your Supabase SQL Editor.`;
  }
  if (
    ["42703", "PGRST204"].includes(code) &&
    ["width", "height", "aspect_locked"].some((column) =>
      message.toLowerCase().includes(column),
    )
  ) {
    return `Image resizing is not set up. Run ${CANVAS_IMAGE_LAYOUT_MIGRATION} in your Supabase SQL Editor.`;
  }
  if (
    code === "23514" &&
    message.includes("project_canvas_images_source_location_check")
  ) {
    return `Image downloads are not set up. Run ${CANVAS_IMAGE_DOWNLOAD_MIGRATION} in your Supabase SQL Editor.`;
  }
  if (
    ["42703", "PGRST204"].includes(code) &&
    message.toLowerCase().includes("file_size")
  ) {
    return `Image details are not set up. Run ${CANVAS_IMAGE_DETAILS_MIGRATION} in your Supabase SQL Editor.`;
  }
  if (
    code === "23514" &&
    (message.includes("mime_type") || message.toLowerCase().includes("video/"))
  ) {
    return `Video imports are not set up. Run ${CANVAS_VIDEO_MIGRATION} in your Supabase SQL Editor.`;
  }
  if (
    ["42P01", "PGRST205"].includes(code) ||
    message.toLowerCase().includes("bucket not found")
  ) {
    return `Image uploads are not set up. Run ${CANVAS_IMAGE_MIGRATION} in your Supabase SQL Editor.`;
  }
  if (
    code === "42501" ||
    message.toLowerCase().includes("row-level security")
  ) {
    return "You do not have permission to change images in this project.";
  }

  return message || "Could not process this image. Please try again.";
}

export function formatCanvasImageDate(date: string) {
  const parsedDate = new Date(date);
  return Number.isNaN(parsedDate.getTime())
    ? "Unknown"
    : parsedDate.toLocaleString();
}

export function getCanvasStateErrorMessage(error: unknown) {
  const { code, message } = getCanvasErrorDetails(error);

  if (["42P01", "PGRST205"].includes(code)) {
    return `Canvas saving is not set up. Run ${CANVAS_STATE_MIGRATION} in your Supabase SQL Editor.`;
  }
  if (
    code === "PGRST202" ||
    (["42703", "PGRST204", "PGRST200"].includes(code) &&
      /revision|project_canvas_states/i.test(message))
  ) {
    return `Reliable canvas saving is not set up. Run ${CANVAS_SAVE_MIGRATION} in your Supabase SQL Editor.`;
  }
  if (
    code === "42501" ||
    message.toLowerCase().includes("row-level security")
  ) {
    return "You do not have permission to change this project's canvas.";
  }

  return message || "Could not save this canvas. Please try again.";
}

export const panelClass =
  "absolute flex items-center gap-1 rounded-xl border-2 border-black/5 bg-[#333333] p-0.5 text-white";
export const CANVAS_RESIZE_HANDLES: {
  id: CanvasResizeHandle;
  cursor: string;
  position: string;
}[] = [
  {
    id: "nw",
    cursor: "nwse-resize",
    position: "left-0 top-0 -translate-x-1/2 -translate-y-1/2",
  },
  {
    id: "ne",
    cursor: "nesw-resize",
    position: "right-0 top-0 translate-x-1/2 -translate-y-1/2",
  },
  {
    id: "se",
    cursor: "nwse-resize",
    position: "bottom-0 right-0 translate-x-1/2 translate-y-1/2",
  },
  {
    id: "sw",
    cursor: "nesw-resize",
    position: "bottom-0 left-0 -translate-x-1/2 translate-y-1/2",
  },
];
export const CANVAS_GRID_SIZE = 24;
export const CANVAS_ALIGNMENT_THRESHOLD = 6;
export const MIN_CANVAS_ZOOM = 0.01;
export const MAX_CANVAS_ZOOM = 2;
export const CANVAS_ZOOM_STEP = 0.1;
export const MAX_CANVAS_HISTORY = 10;
export const CANVAS_IMAGE_BUCKET = "project-inspiration";
export const CANVAS_IMAGE_URL_TTL = 60 * 60 * 24;
export const CANVAS_IMAGE_SOURCES_MIGRATION =
  "supabase/migrations/20261213125000_canvas_image_sources.sql";
const CANVAS_IMAGE_DOWNLOAD_MIGRATION =
  "supabase/migrations/20261213133400_canvas_image_downloads.sql";
const CANVAS_IMAGE_MIGRATION =
  "supabase/migrations/20261213100000_project_inspiration_images.sql";
const CANVAS_IMAGE_DETAILS_MIGRATION =
  "supabase/migrations/20261213114000_canvas_image_details.sql";
export const CANVAS_IMAGE_LAYOUT_MIGRATION =
  "supabase/migrations/20261217183000_canvas_image_layout.sql";
const CANVAS_VIDEO_MIGRATION =
  "supabase/migrations/20261213160000_canvas_video_media.sql";
const CANVAS_MEDIA_R2_MIGRATION =
  "supabase/migrations/20261214014500_canvas_media_r2.sql";
const CANVAS_STATE_MIGRATION =
  "supabase/migrations/20261213112500_project_canvas_state.sql";
const CANVAS_SAVE_MIGRATION =
  "supabase/migrations/20261214073000_canvas_save_reliability.sql";
const CANVAS_VIDEO_AUTOPLAY_STORAGE_KEY = "supasight-canvas-video-autoplay";
const CANVAS_RULERS_STORAGE_KEY = "supasight-canvas-rulers-visible";
const CANVAS_RULER_LABELS_STORAGE_KEY = "supasight-canvas-ruler-labels-visible";
const canvasVideoAutoplaySubscribers = new Set<() => void>();
const canvasRulersVisibleSubscribers = new Set<() => void>();
const canvasRulerLabelsVisibleSubscribers = new Set<() => void>();
let canvasVideoAutoplayFallback = true;
let canvasVideoAutoplayStorageErrorReported = false;
let canvasRulersStorageErrorReported = false;
let canvasRulerLabelsStorageErrorReported = false;

function getCanvasRulersStorageKey(projectId: string | null) {
  return `${CANVAS_RULERS_STORAGE_KEY}:${projectId ?? "local"}`;
}

function getCanvasRulerLabelsStorageKey(projectId: string | null) {
  return `${CANVAS_RULER_LABELS_STORAGE_KEY}:${projectId ?? "local"}`;
}

export function getCanvasVideoAutoplaySnapshot() {
  if (typeof window === "undefined") return true;

  try {
    const savedPreference = window.localStorage.getItem(
      CANVAS_VIDEO_AUTOPLAY_STORAGE_KEY,
    );
    return savedPreference === null ? true : savedPreference === "true";
  } catch (error) {
    if (!canvasVideoAutoplayStorageErrorReported) {
      console.error("Could not read the video autoplay preference:", error);
      canvasVideoAutoplayStorageErrorReported = true;
    }
    return canvasVideoAutoplayFallback;
  }
}

export function subscribeToCanvasVideoAutoplay(listener: () => void) {
  canvasVideoAutoplaySubscribers.add(listener);
  const handleStorage = (event: StorageEvent) => {
    if (event.key === CANVAS_VIDEO_AUTOPLAY_STORAGE_KEY || event.key === null) {
      listener();
    }
  };
  window.addEventListener("storage", handleStorage);

  return () => {
    canvasVideoAutoplaySubscribers.delete(listener);
    window.removeEventListener("storage", handleStorage);
  };
}

export function saveCanvasVideoAutoplayPreference(value: boolean) {
  canvasVideoAutoplayFallback = value;
  try {
    window.localStorage.setItem(
      CANVAS_VIDEO_AUTOPLAY_STORAGE_KEY,
      String(value),
    );
    canvasVideoAutoplayStorageErrorReported = false;
  } catch (error) {
    if (!canvasVideoAutoplayStorageErrorReported) {
      console.error("Could not save the video autoplay preference:", error);
      canvasVideoAutoplayStorageErrorReported = true;
    }
  }

  canvasVideoAutoplaySubscribers.forEach((listener) => listener());
}

export function getCanvasRulersVisibleSnapshot(projectId: string | null) {
  if (typeof window === "undefined") return true;

  try {
    const savedPreference = window.localStorage.getItem(
      getCanvasRulersStorageKey(projectId),
    );
    return savedPreference === null ? true : savedPreference === "true";
  } catch (error) {
    if (!canvasRulersStorageErrorReported) {
      console.error("Could not read the canvas ruler preference:", error);
      canvasRulersStorageErrorReported = true;
    }
    return true;
  }
}

export function subscribeToCanvasRulersVisible(
  projectId: string | null,
  listener: () => void,
) {
  canvasRulersVisibleSubscribers.add(listener);
  const storageKey = getCanvasRulersStorageKey(projectId);
  const handleStorage = (event: StorageEvent) => {
    if (event.key === storageKey || event.key === null) listener();
  };
  window.addEventListener("storage", handleStorage);

  return () => {
    canvasRulersVisibleSubscribers.delete(listener);
    window.removeEventListener("storage", handleStorage);
  };
}

export function saveCanvasRulersVisiblePreference(
  projectId: string | null,
  visible: boolean,
) {
  try {
    window.localStorage.setItem(
      getCanvasRulersStorageKey(projectId),
      String(visible),
    );
    canvasRulersStorageErrorReported = false;
  } catch (error) {
    if (!canvasRulersStorageErrorReported) {
      console.error("Could not save the canvas ruler preference:", error);
      canvasRulersStorageErrorReported = true;
    }
  }

  canvasRulersVisibleSubscribers.forEach((listener) => listener());
}

export function getCanvasRulerLabelsVisibleSnapshot(projectId: string | null) {
  if (typeof window === "undefined") return true;

  try {
    const savedPreference = window.localStorage.getItem(
      getCanvasRulerLabelsStorageKey(projectId),
    );
    return savedPreference === null ? true : savedPreference === "true";
  } catch (error) {
    if (!canvasRulerLabelsStorageErrorReported) {
      console.error("Could not read the canvas ruler labels preference:", error);
      canvasRulerLabelsStorageErrorReported = true;
    }
    return true;
  }
}

export function subscribeToCanvasRulerLabelsVisible(
  projectId: string | null,
  listener: () => void,
) {
  canvasRulerLabelsVisibleSubscribers.add(listener);
  const storageKey = getCanvasRulerLabelsStorageKey(projectId);
  const handleStorage = (event: StorageEvent) => {
    if (event.key === storageKey || event.key === null) listener();
  };
  window.addEventListener("storage", handleStorage);

  return () => {
    canvasRulerLabelsVisibleSubscribers.delete(listener);
    window.removeEventListener("storage", handleStorage);
  };
}

export function saveCanvasRulerLabelsVisiblePreference(
  projectId: string | null,
  visible: boolean,
) {
  try {
    window.localStorage.setItem(
      getCanvasRulerLabelsStorageKey(projectId),
      String(visible),
    );
    canvasRulerLabelsStorageErrorReported = false;
  } catch (error) {
    if (!canvasRulerLabelsStorageErrorReported) {
      console.error("Could not save the canvas ruler labels preference:", error);
      canvasRulerLabelsStorageErrorReported = true;
    }
  }

  canvasRulerLabelsVisibleSubscribers.forEach((listener) => listener());
}

export const buttonClass =
  "flex items-center  cursor-pointer rounded-lg hover:bg-[#555] p-1 w-8 h-8 justify-center hover:bg-";
export const buttonClass2 =
  "flex items-center  cursor-pointer text-xs   pr-2 font-semibold gap-1 rounded-lg hover:bg-[#555] p-1 w-fit h-8 justify-center hover:bg-white/20";
export const buttonControls =
  "flex items-center  cursor-pointer rounded-lg bg-[#555] p-1 w-8 h-8 justify-center hover:bg-white/30";
export const commands = [
  { label: "Auto arrange", shortcut: "⌘ - Shift - K" },
  { label: "forward", shortcut: "Shift + F" },
  { label: "backward", shortcut: "Shift + B" },
  { label: "Copy", shortcut: "⌘  C" },
  { label: "Paste", shortcut: "⌘  V" },
  { label: "Delete", shortcut: "⌫" },
  { label: "Undo", shortcut: "⌘  Z" },
  { label: "Redo", shortcut: "⌘  Y" },
  { label: "Square", shortcut: "s" },
  { label: "circle", shortcut: "o" },
  { label: "line", shortcut: "l" },
];

