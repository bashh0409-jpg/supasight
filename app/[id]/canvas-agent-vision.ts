"use client";

import { isCanvasLayerTransformed } from "@/lib/canvas-layout";
import {
  getCanvasDrawingFill,
  getCanvasDrawingShapePath,
} from "@/lib/canvas-drawing";
import { getCanvasNotePadding, getCanvasNoteTextShape } from "./canvas-note";
import {
  DEFAULT_CANVAS_SHAPE_FILL,
  fitCanvasCornerRadii,
  getCanvasCornerRadii,
  getCanvasShapeGeometry,
  type CanvasAppearance,
  type CanvasCornerRadii,
} from "@/lib/canvas-appearance";
import { hasCanvasMediaEdits, renderCanvasMedia } from "@/lib/canvas-media-render";
import { CLIENT_MAX_AGENT_ATTACHMENT_BYTES } from "../../lib/ai/agent-request";
import { parseColorValue } from "../components/sidebar/styles/controls/color";
import {
  DEFAULT_CANVAS_TEXT_FONT_FAMILY,
  getCanvasTextLetterSpacingPx,
  getCanvasTextLineHeightPx,
  getCanvasTextSegments,
  getCanvasTextTypography,
  hasCanvasTextDecoration,
  type CanvasTextShape,
  type CanvasTextTypography,
} from "./canvas-text";
import { getFittedCanvasTextFontSize } from "./canvas-text-layout";
import {
  CANVAS_MEDIA_PARALLEL_TRANSFERS,
  downloadStoredCanvasMedia,
  isCanvasVideoType,
  isProjectId,
  settleWithConcurrency,
} from "./canvas-media";
import {
  getCanvasFrameParentMap,
  getHiddenCanvasItemKeys,
  getCanvasShapeBoxSize,
  isCanvasResizableShape,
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

function mediaEditKey(image: CanvasImage) {
  const { fit, crop, grade } = image.appearance ?? {};
  return hasCanvasMediaEdits(image.appearance)
    ? `${mediaCacheKey(image)}:${image.width}x${image.height}:${JSON.stringify({ fit, crop, grade })}`
    : mediaCacheKey(image);
}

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
  const cachedFile = selectionFileCache.get(mediaEditKey(image));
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
    !hasCanvasMediaEdits(image.appearance) &&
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
  const transformed = isCanvasLayerTransformed(image ?? shape ?? {});
  const measuredWidth =
    rect && rect.width > 0
      ? transformed
        ? element?.offsetWidth
        : rect.width / zoom
      : undefined;
  const measuredHeight =
    rect && rect.height > 0
      ? transformed
        ? element?.offsetHeight
        : rect.height / zoom
      : undefined;
  const fallbackSize = shape ? getCanvasShapeBoxSize(shape) : null;
  const width =
    shape && isCanvasResizableShape(shape)
      ? shape.width
      : (image?.width ?? measuredWidth ?? fallbackSize?.width ?? 120);
  const height =
    shape && isCanvasResizableShape(shape)
      ? shape.height
      : (image?.height ?? measuredHeight ?? fallbackSize?.height ?? 120);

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

function drawTextDecorationLines(
  context: CanvasRenderingContext2D,
  typography: CanvasTextTypography,
  x: number,
  middle: number,
  width: number,
  size: number,
) {
  const thickness = Math.max(1, size / 14);
  if (hasCanvasTextDecoration(typography.decoration, "underline")) {
    context.fillRect(x, middle + size * 0.45, width, thickness);
  }
  if (hasCanvasTextDecoration(typography.decoration, "strikethrough")) {
    context.fillRect(x, middle, width, thickness);
  }
}

function drawMixedText(
  context: CanvasRenderingContext2D,
  shape: CanvasTextShape,
  box: ItemBox,
  base: CanvasTextTypography,
  baseSize: number,
  appFont: string,
  keepDark = false,
) {
  const baseAlpha = context.globalAlpha;
  type Token = {
    text: string;
    width: number;
    size: number;
    lineHeight: number;
    font: string;
    spacing: string;
    color: string;
    typography: CanvasTextTypography;
  };
  const maxWidth = Math.max(1, box.width);
  const lines: Token[][] = [[]];
  let lineWidth = 0;
  const scale = baseSize / base.fontSize;

  for (const segment of getCanvasTextSegments(base, shape.text.length, shape.runs)) {
    const typography = segment.typography;
    const size = typography.fontSize * scale;
    const family =
      typography.fontFamily === DEFAULT_CANVAS_TEXT_FONT_FAMILY
        ? appFont
        : `"${typography.fontFamily}", ${appFont}`;
    let color = typography.color ?? "#fafafa";
    const { red, green, blue } = parseColorValue(color);
    if (!keepDark && 0.299 * red + 0.587 * green + 0.114 * blue < 60) color = "#fafafa";
    const font = `${hasCanvasTextDecoration(typography.decoration, "italic") ? "italic " : ""}${typography.fontWeight} ${size}px ${family}`;
    const spacing = `${getCanvasTextLetterSpacingPx(typography, size)}px`;
    const lineHeight = getCanvasTextLineHeightPx(typography, size);
    context.font = font;
    context.letterSpacing = spacing;

    let text = shape.text.slice(segment.start, segment.end);
    if (typography.textCase === "uppercase") text = text.toUpperCase();
    if (typography.textCase === "lowercase") text = text.toLowerCase();
    if (typography.textCase === "capitalize") {
      text = text.replace(/(^|\s)(\S)/g, (_, space, char) => space + char.toUpperCase());
    }
    text.split("\n").forEach((paragraph, index) => {
      if (index > 0) {
        lines.push([]);
        lineWidth = 0;
      }
      for (const word of paragraph.split(/(\s+)/)) {
        if (!word) continue;
        const width = context.measureText(word).width;
        if (lineWidth > 0 && lineWidth + width > maxWidth) {
          lines.push([]);
          lineWidth = 0;
          if (!word.trim()) continue;
        }
        lines[lines.length - 1].push({
          text: word,
          width,
          size,
          lineHeight,
          font,
          spacing,
          color,
          typography,
        });
        lineWidth += width;
      }
    });
  }

  const fallbackHeight = getCanvasTextLineHeightPx(base, baseSize);
  const heights = lines.map((line) =>
    Math.max(fallbackHeight, ...line.map((token) => token.lineHeight)),
  );
  const blockHeight = heights.reduce((sum, height) => sum + height, 0);
  let y =
    base.verticalAlign === "middle"
      ? (box.height - blockHeight) / 2
      : base.verticalAlign === "bottom"
        ? box.height - blockHeight
        : 0;
  context.textBaseline = "middle";
  lines.forEach((line, index) => {
    const width = line.reduce((sum, token) => sum + token.width, 0);
    let x =
      base.textAlign === "center"
        ? (maxWidth - width) / 2
        : base.textAlign === "right"
          ? maxWidth - width
          : 0;
    const middle = y + heights[index] / 2;
    for (const token of line) {
      context.font = token.font;
      context.letterSpacing = token.spacing;
      context.fillStyle = token.color;
      context.globalAlpha = baseAlpha * token.typography.opacity / 100;
      context.fillText(token.text, x, middle);
      drawTextDecorationLines(
        context,
        token.typography,
        x,
        middle,
        token.width,
        token.size,
      );
      x += token.width;
    }
    y += heights[index];
  });
}

function getSurfacePath(box: ItemBox, appearance: CanvasAppearance | undefined, inset = 0) {
  const path = new Path2D();
  const width = Math.max(0, box.width - inset * 2);
  const height = Math.max(0, box.height - inset * 2);
  const corners = getCanvasCornerRadii(appearance).map((corner) => Math.max(0, corner - inset)) as CanvasCornerRadii;
  path.roundRect(inset, inset, width, height, fitCanvasCornerRadii(corners, width, height));
  return path;
}

function withShadow(
  context: CanvasRenderingContext2D,
  appearance: CanvasAppearance | undefined,
  draw: () => void,
) {
  const shadow = appearance?.shadow;
  if (!shadow) return draw();
  const transform = context.getTransform();
  const scale = Math.hypot(transform.a, transform.b);
  context.save();
  context.shadowColor = shadow.color;
  context.shadowOffsetX = shadow.x * scale;
  context.shadowOffsetY = shadow.y * scale;
  context.shadowBlur = shadow.blur * scale;
  draw();
  context.restore();
}

function strokeSurface(context: CanvasRenderingContext2D, box: ItemBox, appearance: CanvasAppearance | undefined) {
  const stroke = appearance?.stroke;
  if (!stroke || stroke.width <= 0) return;
  context.strokeStyle = stroke.color;
  context.lineWidth = stroke.width;
  context.stroke(getSurfacePath(box, appearance, stroke.width / 2));
}

function drawText(
  context: CanvasRenderingContext2D,
  shape: CanvasTextShape,
  box: ItemBox,
  keepDark = false,
) {
  const typography = getCanvasTextTypography(shape);
  const fontSize =
    typography.sizeUnit === "fit"
      ? getFittedCanvasTextFontSize(shape)
      : typography.fontSize;
  const lineHeight = getCanvasTextLineHeightPx(typography, fontSize);
  const appFont =
    getComputedStyle(document.documentElement)
      .getPropertyValue("--font-geist-sans")
      .trim() || "sans-serif";
  if (shape.runs?.length) {
    drawMixedText(context, shape, box, typography, fontSize, appFont, keepDark);
    return;
  }
  const family =
    typography.fontFamily === DEFAULT_CANVAS_TEXT_FONT_FAMILY
      ? appFont
      : `"${typography.fontFamily}", ${appFont}`;
  let color = typography.color ?? "#fafafa";
  const { red, green, blue } = parseColorValue(color);
  // Keep dark text readable against the snapshot's dark background.
  if (!keepDark && 0.299 * red + 0.587 * green + 0.114 * blue < 60) color = "#fafafa";
  context.fillStyle = color;
  context.globalAlpha = context.globalAlpha * typography.opacity / 100;
  context.font = `${hasCanvasTextDecoration(typography.decoration, "italic") ? "italic " : ""}${typography.fontWeight} ${fontSize}px ${family}`;
  context.letterSpacing = `${getCanvasTextLetterSpacingPx(typography, fontSize)}px`;
  context.textBaseline = "middle";
  const maxWidth = Math.max(1, box.width);
  let text = shape.text || "Text";
  if (typography.textCase === "uppercase") text = text.toUpperCase();
  if (typography.textCase === "lowercase") text = text.toLowerCase();
  if (typography.textCase === "capitalize") {
    text = text.replace(/(^|\s)(\S)/g, (_, space, char) => space + char.toUpperCase());
  }
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    let current = "";
    for (const word of paragraph.split(/(\s+)/)) {
      const next = current + word;
      if (current && context.measureText(next).width > maxWidth) {
        lines.push(current.trimEnd());
        current = word.trimStart();
      } else {
        current = next;
      }
    }
    lines.push(current.trimEnd());
  }
  const blockHeight = lines.length * lineHeight;
  let y =
    typography.verticalAlign === "middle"
      ? (box.height - blockHeight) / 2
      : typography.verticalAlign === "bottom"
        ? box.height - blockHeight
        : 0;
  for (const line of lines) {
    const width = Math.min(maxWidth, context.measureText(line).width);
    const x =
      typography.textAlign === "center"
        ? (maxWidth - width) / 2
        : typography.textAlign === "right"
          ? maxWidth - width
          : 0;
    const middle = y + lineHeight / 2;
    context.fillText(line, x, middle, maxWidth);
    drawTextDecorationLines(context, typography, x, middle, width, fontSize);
    y += lineHeight;
  }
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
    const path = getSurfacePath(box, shape.appearance);
    context.fillStyle = shape.fill ?? "#ffffff";
    withShadow(context, shape.appearance, () => context.fill(path));
    if (shape.appearance?.stroke) {
      strokeSurface(context, box, shape.appearance);
    } else {
      context.strokeStyle = "rgba(0,0,0,0.12)";
      context.lineWidth = 1;
      context.stroke(path);
    }
    context.restore();
    return;
  }

  if (shape.kind === "Text") {
    drawText(context, shape, box);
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

  if (shape.kind === "Drawing") {
    context.strokeStyle = shape.color;
    context.lineWidth = shape.strokeWidth;
    context.lineCap = "round";
    context.lineJoin = "round";
    const path = new Path2D(getCanvasDrawingShapePath(shape));
    const fill = getCanvasDrawingFill(shape);
    if (fill) {
      context.fillStyle = fill;
      withShadow(context, shape.appearance, () => context.fill(path));
      if (!shape.noStroke) context.stroke(path);
    } else if (!shape.noStroke) {
      withShadow(context, shape.appearance, () => context.stroke(path));
    }
    context.restore();
    return;
  }

  if (shape.kind === "Note") {
    const path = getSurfacePath(box, shape.appearance);
    context.fillStyle = shape.fill;
    withShadow(context, shape.appearance, () => context.fill(path));
    strokeSurface(context, box, shape.appearance);
    context.clip(path);
    if (shape.text.trim()) {
      const padding = getCanvasNotePadding(shape);
      const text = getCanvasNoteTextShape(shape);
      context.translate(padding, padding);
      drawText(context, text, { ...box, width: text.width, height: text.height }, true);
    }
    context.restore();
    return;
  }

  const geometry = getCanvasShapeGeometry(shape.kind, box.width, box.height, shape.appearance);
  let path = new Path2D();
  if (geometry.kind === "path") path = new Path2D(geometry.d);
  else if (geometry.kind === "ellipse") {
    path.ellipse(geometry.cx, geometry.cy, geometry.rx, geometry.ry, 0, 0, Math.PI * 2);
  } else {
    path.roundRect(geometry.x, geometry.y, geometry.width, geometry.height, geometry.radius);
  }
  context.fillStyle = shape.fill ?? DEFAULT_CANVAS_SHAPE_FILL;
  withShadow(context, shape.appearance, () => context.fill(path));
  const stroke = shape.appearance?.stroke;
  if (stroke && stroke.width > 0) {
    context.strokeStyle = stroke.color;
    context.lineWidth = stroke.width;
    context.lineJoin = "round";
    context.stroke(path);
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
    const media = hasCanvasMediaEdits(image.appearance)
      ? renderCanvasMedia(
          bitmap,
          bitmap,
          { width: image.width ?? bitmap.width, height: image.height ?? bitmap.height },
          image.appearance,
          1,
          maxDimension,
        )
      : bitmap;
    const scale = Math.min(
      1,
      maxDimension / Math.max(media.width, media.height, 1),
    );
    const width = Math.max(1, Math.round(media.width * scale));
    const height = Math.max(1, Math.round(media.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error(`Could not prepare ${image.fileName}.`);
    context.fillStyle = "#111111";
    context.fillRect(0, 0, width, height);
    context.drawImage(media, 0, 0, width, height);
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

  const cacheKey = mediaEditKey(image);
  const cachedFile = selectionFileCache.get(cacheKey);
  if (cachedFile) return cachedFile;

  const blob = await loadCanvasImageBlob(image, projectId);
  const isVideo = !!image.mimeType && isCanvasVideoType(image.mimeType);
  const baseName = image.fileName.replace(/\.[^.]+$/, "") || "canvas-image";
  const fileName = isVideo ? `${baseName}.jpg` : image.fileName;
  const canKeepOriginal =
    !isVideo &&
    !hasCanvasMediaEdits(image.appearance) &&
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
  const hidden = getHiddenCanvasItemKeys(snapshot.shapes, snapshot.images);
  const keys = normalizeCanvasItemOrder(
    snapshot.itemOrder,
    snapshot.shapes,
    snapshot.images,
  ).filter((key) => !hidden.has(key));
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
    const extents = boxes.map((box) => {
      const item =
        snapshot.images.find((image) => `image:${image.id}` === box.key) ??
        snapshot.shapes.find((shape) => `shape:${shape.id}` === box.key);
      const radians = ((item?.rotation ?? 0) * Math.PI) / 180;
      const cos = Math.abs(Math.cos(radians));
      const sin = Math.abs(Math.sin(radians));
      return {
        x: box.x,
        y: box.y,
        halfWidth: (box.width * cos + box.height * sin) / 2,
        halfHeight: (box.width * sin + box.height * cos) / 2,
      };
    });
    minX = Math.min(...extents.map((box) => box.x - box.halfWidth));
    minY = Math.min(...extents.map((box) => box.y - box.halfHeight));
    maxX = Math.max(...extents.map((box) => box.x + box.halfWidth));
    maxY = Math.max(...extents.map((box) => box.y + box.halfHeight));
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
    snapshot.images.filter((image) => !hidden.has(`image:${image.id}`)),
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

  const parents = getCanvasFrameParentMap(snapshot.shapes);
  const opacityOf = (key: string, item: CanvasShape | CanvasImage) => {
    let opacity = (item.appearance?.opacity ?? 100) / 100;
    let parent = parents.get(key);
    for (let depth = 0; parent && depth < snapshot.shapes.length; depth++) {
      const frame = snapshot.shapes.find((shape) => `shape:${shape.id}` === parent);
      opacity *= (frame?.appearance?.opacity ?? 100) / 100;
      parent = parents.get(parent);
    }
    return opacity;
  };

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
      const item = shape ?? image;
      if (!item) continue;
      context.save();
      context.globalAlpha = opacityOf(box.key, item);
      if (isCanvasLayerTransformed(item)) {
        context.translate(box.x, box.y);
        context.rotate(((item.rotation ?? 0) * Math.PI) / 180);
        context.scale(item.flipX ? -1 : 1, item.flipY ? -1 : 1);
        context.translate(-box.x, -box.y);
      }
      if (shape) {
        drawShape(context, shape, box, left, top);
      } else if (image) {
        const bitmap = bitmaps.get(image.id);
        context.translate(left, top);
        const path = getSurfacePath(box, image.appearance);
        if (bitmap) {
          if (image.appearance?.shadow) {
            const outside = new Path2D();
            outside.rect(-1e5, -1e5, 2e5, 2e5);
            outside.addPath(path);
            context.save();
            context.clip(outside, "evenodd");
            context.fillStyle = "#000000";
            withShadow(context, image.appearance, () => context.fill(path));
            context.restore();
          }
          context.save();
          context.clip(path);
          const media = hasCanvasMediaEdits(image.appearance)
            ? renderCanvasMedia(bitmap, bitmap, box, image.appearance, 1, SNAPSHOT_MAX_DIMENSION)
            : bitmap;
          context.drawImage(media, 0, 0, box.width, box.height);
          context.restore();
        } else {
          context.fillStyle = "#27272a";
          withShadow(context, image.appearance, () => context.fill(path));
        }
        strokeSurface(context, box, image.appearance);
      }
      context.restore();
    }
  } finally {
    bitmaps.forEach((bitmap) => bitmap.close());
  }

  return encodeJpeg(canvas, CANVAS_SNAPSHOT_ATTACHMENT_NAME, SNAPSHOT_MAX_BYTES);
}
