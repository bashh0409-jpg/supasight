"use client";

import { CLIENT_MAX_AGENT_ATTACHMENT_BYTES } from "../../lib/ai/agent-request";
import {
  CANVAS_MEDIA_PARALLEL_TRANSFERS,
  downloadStoredCanvasMedia,
  isCanvasVideoType,
  isProjectId,
  settleWithConcurrency,
} from "./canvas-media";
import {
  normalizeCanvasItemOrder,
  type CanvasImage,
  type CanvasShape,
  type CanvasSnapshot,
} from "./canvas-model";

export const CANVAS_SNAPSHOT_ATTACHMENT_NAME = "canvas.jpg";

const SNAPSHOT_MAX_DIMENSION = 1400;
const SNAPSHOT_MAX_BYTES = 900 * 1024;
const SELECTION_MAX_DIMENSION = 1280;
const SELECTION_MAX_BYTES = 900 * 1024;
const SNAPSHOT_PADDING = 48;
const EMPTY_SNAPSHOT_SIZE = { width: 960, height: 640 };

type CanvasWorld = HTMLDivElement | null;

type ItemBox = {
  key: string;
  x: number;
  y: number;
  width: number;
  height: number;
};

const mediaBlobCache = new Map<string, Promise<Blob>>();
const selectionFileCache = new Map<string, File>();

function mediaCacheKey(image: CanvasImage) {
  return `${image.id}:${image.storagePath ?? image.signedUrl ?? image.fileName}`;
}

async function readCanvasImageBlob(
  image: CanvasImage,
  projectId: string | null,
) {
  if (image.sourceFile) return image.sourceFile;
  if (projectId && isProjectId(projectId) && image.storagePath) {
    return downloadStoredCanvasMedia(projectId, image.storagePath);
  }

  const sourceUrl = image.sourceUrl ?? image.signedUrl;
  if (sourceUrl?.startsWith("blob:") || sourceUrl?.startsWith("/")) {
    const response = await fetch(sourceUrl);
    if (!response.ok) {
      throw new Error(`Could not read ${image.fileName}.`);
    }
    return response.blob();
  }

  throw new Error(`Could not read ${image.fileName}.`);
}

export async function loadCanvasImageBlob(
  image: CanvasImage,
  projectId: string | null,
) {
  if (image.sourceFile) return image.sourceFile;

  const key = mediaCacheKey(image);
  const cached = mediaBlobCache.get(key);
  if (cached) return cached;

  const pending = readCanvasImageBlob(image, projectId).catch((error) => {
    mediaBlobCache.delete(key);
    throw error;
  });
  mediaBlobCache.set(key, pending);
  return pending;
}

export function getSelectedCanvasMediaPreview({
  selectedCanvasItem,
  images,
}: {
  selectedCanvasItem: string | null;
  images: CanvasImage[];
}) {
  if (!selectedCanvasItem?.startsWith("image:")) return null;
  const imageId = selectedCanvasItem.slice("image:".length);
  const image = images.find((item) => item.id === imageId);
  if (!image) return null;

  const isVideo = !!image.mimeType && isCanvasVideoType(image.mimeType);
  const cachedFile = selectionFileCache.get(mediaCacheKey(image));
  if (cachedFile) {
    return {
      name: cachedFile.name,
      previewUrl: null,
      file: cachedFile,
    };
  }

  if (
    image.sourceFile &&
    !isVideo &&
    image.sourceFile.type.startsWith("image/")
  ) {
    return {
      name: image.fileName,
      previewUrl: null,
      file: image.sourceFile,
    };
  }

  return {
    name: image.fileName,
    previewUrl: !isVideo && image.signedUrl ? image.signedUrl : null,
    file: null,
  };
}

function measureItem(
  key: string,
  image: CanvasImage | undefined,
  shape: CanvasShape | undefined,
  canvasWorld: CanvasWorld,
  canvasZoom: number,
): ItemBox | null {
  if (!image && !shape) return null;
  const [, id] = key.split(":");
  const selector = image
    ? `[data-canvas-image-id="${id}"]`
    : `[data-canvas-shape-id="${id}"]`;
  const element = canvasWorld?.querySelector<HTMLElement>(selector);
  const rect = element?.getBoundingClientRect();
  const zoom = Math.max(canvasZoom, 0.01);
  const measuredWidth = rect && rect.width > 0 ? rect.width / zoom : undefined;
  const measuredHeight =
    rect && rect.height > 0 ? rect.height / zoom : undefined;
  const width =
    shape?.kind === "Frame"
      ? shape.width
      : (image?.width ??
        measuredWidth ??
        (shape?.kind === "Link" ? 256 : 120));
  const height =
    shape?.kind === "Frame"
      ? shape.height
      : (image?.height ??
        measuredHeight ??
        (shape?.kind === "Link" ? 64 : 120));

  return {
    key,
    x: image?.x ?? shape?.x ?? 0,
    y: image?.y ?? shape?.y ?? 0,
    width,
    height,
  };
}

function canvasToBlob(canvas: HTMLCanvasElement, quality: number) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Could not encode the canvas snapshot."));
      },
      "image/jpeg",
      quality,
    );
  });
}

async function encodeJpeg(
  canvas: HTMLCanvasElement,
  fileName: string,
  maxBytes: number,
) {
  let quality = 0.82;
  let blob = await canvasToBlob(canvas, quality);
  while (blob.size > maxBytes && quality > 0.4) {
    quality -= 0.12;
    blob = await canvasToBlob(canvas, quality);
  }
  if (blob.size > CLIENT_MAX_AGENT_ATTACHMENT_BYTES) {
    throw new Error("The canvas preview is too large to send to the agent.");
  }
  return new File([blob], fileName, { type: "image/jpeg" });
}

async function blobToBitmap(blob: Blob) {
  if (typeof createImageBitmap === "function") {
    return createImageBitmap(blob);
  }

  const objectUrl = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = objectUrl;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth || image.width;
    canvas.height = image.naturalHeight || image.height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Could not read the canvas image.");
    context.drawImage(image, 0, 0);
    return createImageBitmap(canvas);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

async function blobToVideoFrame(blob: Blob, currentTime = 0) {
  const objectUrl = URL.createObjectURL(blob);
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.src = objectUrl;

  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadeddata = () => resolve();
      video.onerror = () => reject(new Error("Could not read the canvas video."));
    });
    if (currentTime > 0 && Number.isFinite(video.duration)) {
      video.currentTime = Math.min(currentTime, Math.max(0, video.duration - 0.05));
      await new Promise<void>((resolve) => {
        video.onseeked = () => resolve();
      });
    }
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 360;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Could not read the canvas video.");
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    return createImageBitmap(canvas);
  } finally {
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(objectUrl);
  }
}

async function mediaToBitmap(
  image: CanvasImage,
  blob: Blob,
  canvasWorld: CanvasWorld,
) {
  const isVideo = !!image.mimeType && isCanvasVideoType(image.mimeType);
  if (!isVideo) return blobToBitmap(blob);

  const video = canvasWorld?.querySelector<HTMLVideoElement>(
    `[data-canvas-image-id="${image.id}"] video`,
  );
  return blobToVideoFrame(blob, video?.currentTime ?? 0);
}

function drawShape(
  context: CanvasRenderingContext2D,
  shape: CanvasShape,
  box: ItemBox,
  left: number,
  top: number,
) {
  context.save();
  context.translate(left, top);
  if (shape.kind === "Frame") {
    context.fillStyle = shape.fill ?? "#ffffff";
    context.fillRect(0, 0, box.width, box.height);
    context.strokeStyle = "rgba(0,0,0,0.12)";
    context.lineWidth = 1;
    context.strokeRect(0.5, 0.5, box.width - 1, box.height - 1);
    context.restore();
    return;
  }

  if (shape.kind === "Link") {
    context.fillStyle = "#ffffff";
    context.strokeStyle = "rgba(0,0,0,0.1)";
    context.lineWidth = 2;
    context.beginPath();
    context.roundRect(0, 0, box.width, box.height, 12);
    context.fill();
    context.stroke();
    context.fillStyle = "rgba(0,0,0,0.55)";
    context.font = "12px sans-serif";
    let hostname = "Link";
    try {
      hostname = new URL(shape.url).hostname;
    } catch {
      hostname = "Invalid saved link";
    }
    context.fillText(hostname, 12, Math.min(box.height - 12, 36), box.width - 24);
    context.restore();
    return;
  }

  context.fillStyle = "#a1a1aa";
  if (shape.kind === "Triangle") {
    context.beginPath();
    context.moveTo(box.width / 2, 4);
    context.lineTo(box.width - 4, box.height - 8);
    context.lineTo(4, box.height - 8);
    context.closePath();
    context.fill();
  } else if (shape.kind === "Circle") {
    context.beginPath();
    context.ellipse(
      box.width / 2,
      box.height / 2,
      Math.max(1, box.width / 2 - 4),
      Math.max(1, box.height / 2 - 4),
      0,
      0,
      Math.PI * 2,
    );
    context.fill();
  } else if (shape.kind === "Line") {
    context.fillRect(4, box.height / 2 - 4, box.width - 8, 8);
  } else {
    context.fillRect(4, 4, box.width - 8, box.height - 8);
  }
  context.restore();
}

export async function compressCanvasMediaFile(
  image: CanvasImage,
  blob: Blob,
  canvasWorld: CanvasWorld,
  fileName: string,
  maxBytes = SELECTION_MAX_BYTES,
  maxDimension = SELECTION_MAX_DIMENSION,
) {
  const bitmap = await mediaToBitmap(image, blob, canvasWorld);
  try {
    const scale = Math.min(
      1,
      maxDimension / Math.max(bitmap.width, bitmap.height, 1),
    );
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error(`Could not prepare ${image.fileName}.`);
    context.fillStyle = "#111111";
    context.fillRect(0, 0, width, height);
    context.drawImage(bitmap, 0, 0, width, height);
    return encodeJpeg(canvas, fileName, maxBytes);
  } finally {
    bitmap.close();
  }
}

export async function getSelectedCanvasMediaFile({
  selectedCanvasItem,
  images,
  projectId,
  canvasWorld,
}: {
  selectedCanvasItem: string | null;
  images: CanvasImage[];
  projectId: string | null;
  canvasWorld: CanvasWorld;
}) {
  if (!selectedCanvasItem?.startsWith("image:")) return null;
  const imageId = selectedCanvasItem.slice("image:".length);
  const image = images.find((item) => item.id === imageId);
  if (!image) return null;

  const cacheKey = mediaCacheKey(image);
  const cachedFile = selectionFileCache.get(cacheKey);
  if (cachedFile) return cachedFile;

  const blob = await loadCanvasImageBlob(image, projectId);
  const isVideo = !!image.mimeType && isCanvasVideoType(image.mimeType);
  const baseName = image.fileName.replace(/\.[^.]+$/, "") || "canvas-image";
  const fileName = isVideo ? `${baseName}.jpg` : image.fileName;
  const canKeepOriginal =
    !isVideo &&
    (blob.type === "image/jpeg" ||
      blob.type === "image/png" ||
      blob.type === "image/webp" ||
      blob.type === "image/gif") &&
    blob.size <= SELECTION_MAX_BYTES;

  const file = canKeepOriginal
    ? blob instanceof File && blob.type
      ? blob
      : new File([blob], fileName, {
          type: blob.type || image.mimeType || "image/jpeg",
        })
    : await compressCanvasMediaFile(
        image,
        blob,
        canvasWorld,
        `${baseName}.jpg`,
      );
  selectionFileCache.set(cacheKey, file);
  return file;
}

export async function captureCanvasAgentPreview({
  snapshot,
  projectId,
  canvasWorld,
  canvasZoom,
}: {
  snapshot: CanvasSnapshot;
  projectId: string | null;
  canvasWorld: CanvasWorld;
  canvasZoom: number;
}) {
  const keys = normalizeCanvasItemOrder(
    snapshot.itemOrder,
    snapshot.shapes,
    snapshot.images,
  );
  const boxes = keys.flatMap((key) => {
    const image = snapshot.images.find((item) => `image:${item.id}` === key);
    const shape = snapshot.shapes.find((item) => `shape:${item.id}` === key);
    const box = measureItem(key, image, shape, canvasWorld, canvasZoom);
    return box ? [box] : [];
  });

  let minX = 0;
  let minY = 0;
  let maxX = EMPTY_SNAPSHOT_SIZE.width;
  let maxY = EMPTY_SNAPSHOT_SIZE.height;
  if (boxes.length > 0) {
    minX = Math.min(...boxes.map((box) => box.x - box.width / 2));
    minY = Math.min(...boxes.map((box) => box.y - box.height / 2));
    maxX = Math.max(...boxes.map((box) => box.x + box.width / 2));
    maxY = Math.max(...boxes.map((box) => box.y + box.height / 2));
  }

  const worldWidth = Math.max(1, maxX - minX + SNAPSHOT_PADDING * 2);
  const worldHeight = Math.max(1, maxY - minY + SNAPSHOT_PADDING * 2);
  const scale = Math.min(
    1,
    SNAPSHOT_MAX_DIMENSION / Math.max(worldWidth, worldHeight),
  );
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(worldWidth * scale));
  canvas.height = Math.max(1, Math.round(worldHeight * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not capture the canvas.");

  context.fillStyle = "#111111";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.scale(scale, scale);
  context.translate(SNAPSHOT_PADDING - minX, SNAPSHOT_PADDING - minY);

  const bitmaps = new Map<string, ImageBitmap>();
  await settleWithConcurrency(
    snapshot.images,
    CANVAS_MEDIA_PARALLEL_TRANSFERS,
    async (image) => {
      try {
        const blob = await loadCanvasImageBlob(image, projectId);
        bitmaps.set(image.id, await mediaToBitmap(image, blob, canvasWorld));
      } catch {
        // Keep going so a missing file does not block the rest of the board.
      }
    },
  );

  try {
    for (const box of boxes) {
      const image = snapshot.images.find(
        (item) => `image:${item.id}` === box.key,
      );
      const shape = snapshot.shapes.find(
        (item) => `shape:${item.id}` === box.key,
      );
      const left = box.x - box.width / 2;
      const top = box.y - box.height / 2;
      if (shape) {
        drawShape(context, shape, box, left, top);
        continue;
      }
      if (!image) continue;
      const bitmap = bitmaps.get(image.id);
      if (bitmap) {
        context.drawImage(bitmap, left, top, box.width, box.height);
      } else {
        context.fillStyle = "#27272a";
        context.fillRect(left, top, box.width, box.height);
      }
    }
  } finally {
    bitmaps.forEach((bitmap) => bitmap.close());
  }

  return encodeJpeg(canvas, CANVAS_SNAPSHOT_ATTACHMENT_NAME, SNAPSHOT_MAX_BYTES);
}
