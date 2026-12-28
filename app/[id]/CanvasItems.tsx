"use client";

import type { MouseEvent as ReactMouseEvent } from "react";
import { Globe, Pause, Play } from "lucide-react";
import NextImage from "next/image";

import { getCanvasLayerCssTransform } from "@/lib/canvas-layout";
import {
  getCanvasRadiusCss,
  getCanvasShadowCss,
  getCanvasShapeGeometry,
  type CanvasAppearance,
} from "@/lib/canvas-appearance";
import CanvasTextContent from "./CanvasTextContent";
import CanvasMediaSurface from "./CanvasMediaSurface";
import CanvasNoteContent from "./CanvasNoteContent";
import {
  getCanvasDrawingFill,
  getCanvasDrawingHandles,
  getCanvasDrawingPath,
  getCanvasDrawingPoints,
  getCanvasDrawingShapePath,
  getCanvasPenPath,
  type CanvasDrawingShape,
  type CanvasPoint,
} from "@/lib/canvas-drawing";
import type {
  CanvasTextRange,
  CanvasTextRun,
  CanvasTextTypographyUpdate,
} from "./canvas-text";
import {
  getCanvasFrameParentMap,
  getHiddenCanvasItemKeys,
  getLockedCanvasItemKeys,
  MIN_CANVAS_TEXT_HEIGHT,
  type CanvasFrameBounds,
  type CanvasImage,
  type CanvasShape,
} from "./canvas-model";
import {
  CANVAS_RESIZE_HANDLES,
  getCanvasSiteBrandIcon,
  getSafeCanvasLinkUrl,
  isCanvasVideoType,
} from "./canvas-media";

function getSurfaceStyle(appearance: CanvasAppearance | undefined, opacity: number) {
  return {
    opacity: opacity < 1 ? opacity : undefined,
    borderRadius: getCanvasRadiusCss(appearance),
    boxShadow: appearance?.shadow ? getCanvasShadowCss(appearance.shadow) : undefined,
  };
}

function CanvasStrokeOverlay({ appearance }: { appearance: CanvasAppearance | undefined }) {
  const stroke = appearance?.stroke;
  if (!stroke || stroke.width <= 0) return null;
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 box-border border-solid"
      style={{
        borderWidth: stroke.width,
        borderColor: stroke.color,
        borderRadius: getCanvasRadiusCss(appearance),
      }}
    />
  );
}

function CanvasDrawingPoints({
  shape,
  handles,
  zoom,
}: {
  shape: CanvasDrawingShape;
  handles: number[];
  zoom: number;
}) {
  const points = getCanvasDrawingPoints(shape);
  const size = 9 / zoom;
  return handles.map((index) => {
    const point = points[index];
    if (!point) return null;
    return (
      <button
        key={index}
        type="button"
        aria-label={`Move point ${index + 1}`}
        data-canvas-drawing-point={index}
        className="pointer-events-auto absolute z-20 -translate-x-1/2 -translate-y-1/2 cursor-grab rounded-full border-solid border-sky-500 bg-white p-0 hover:bg-sky-500 active:cursor-grabbing"
        style={{ left: point.x, top: point.y, width: size, height: size, borderWidth: 1.5 / zoom }}
      />
    );
  });
}

type CanvasItemsProps = {
  activeTool: string;
  canvasImages: CanvasImage[];
  canvasItemClipPaths: Map<string, string>;
  canvasItemZIndex: Map<string, number>;
  canvasShapes: CanvasShape[];
  canvasVideoAutoplay: boolean;
  canvasZoom: number;
  frameDrawPreview: CanvasFrameBounds | null;
  drawingPreview: { points: CanvasPoint[]; color: string; strokeWidth: number } | null;
  penPreview: {
    points: CanvasPoint[];
    cursor: CanvasPoint | null;
    closing: boolean;
    color: string;
    strokeWidth: number;
  } | null;
  lassoPreview: CanvasPoint[] | null;
  drawingPointHandles: { id: number; handles: number[] } | null;
  movingCanvasItem: string | null;
  playingCanvasVideoIds: Set<string>;
  selectedCanvasItem: string | null;
  selectedCanvasItems?: string[];
  editingCanvasTextId: number | null;
  editingCanvasTextDraft: string;
  editingCanvasTextRuns: CanvasTextRun[];
  canvasTypographyPreview: {
    shapeId: number;
    update: CanvasTextTypographyUpdate;
    range: CanvasTextRange | null;
  } | null;
  marqueePreview: CanvasFrameBounds | null;
  loadCanvasMedia: (image: CanvasImage) => Promise<Blob>;
  onCanvasTextEditStart: (shapeId: number) => void;
  onCanvasTextDraftChange: (value: string, runs: CanvasTextRun[]) => void;
  onCanvasTextSelectionChange: (selection: CanvasTextRange | null) => void;
  onCanvasTextHeightChange: (shapeId: number, height: number) => void;
  onCanvasTextEditCommit: () => void;
  onVideoMouseEnter: (event: ReactMouseEvent<HTMLVideoElement>) => void;
  onVideoMouseLeave: (event: ReactMouseEvent<HTMLVideoElement>) => void;
  onVideoPlaybackToggle: (event: ReactMouseEvent<HTMLButtonElement>) => void;
  onVideoPlayingStateChange: (videoId: string, isPlaying: boolean) => void;
};

export default function CanvasItems({
  activeTool,
  canvasImages,
  canvasItemClipPaths,
  canvasItemZIndex,
  canvasShapes,
  canvasVideoAutoplay,
  canvasZoom,
  frameDrawPreview,
  drawingPreview,
  penPreview,
  lassoPreview,
  drawingPointHandles,
  movingCanvasItem,
  playingCanvasVideoIds,
  selectedCanvasItem,
  selectedCanvasItems,
  editingCanvasTextId,
  editingCanvasTextDraft,
  editingCanvasTextRuns,
  canvasTypographyPreview,
  marqueePreview,
  loadCanvasMedia,
  onCanvasTextEditStart,
  onCanvasTextDraftChange,
  onCanvasTextSelectionChange,
  onCanvasTextHeightChange,
  onCanvasTextEditCommit,
  onVideoMouseEnter,
  onVideoMouseLeave,
  onVideoPlaybackToggle,
  onVideoPlayingStateChange,
}: CanvasItemsProps) {
  const selection = new Set(
    selectedCanvasItems ?? (selectedCanvasItem ? [selectedCanvasItem] : []),
  );
  const canResize =
    selection.size <= 1 &&
    ![...selection].some((key) =>
      getLockedCanvasItemKeys(canvasShapes, canvasImages).has(key),
    );
  const parents = getCanvasFrameParentMap(canvasShapes);
  const hidden = getHiddenCanvasItemKeys(canvasShapes, canvasImages);
  const hiddenStyle = (key: string) =>
    hidden.has(key) ? ({ visibility: "hidden", pointerEvents: "none" } as const) : {};
  const frameOpacity = new Map<string, number>();
  for (const shape of canvasShapes) {
    if (shape.kind === "Frame" && shape.appearance?.opacity !== undefined) {
      frameOpacity.set(`shape:${shape.id}`, shape.appearance.opacity / 100);
    }
  }
  const getOpacity = (key: string, appearance?: CanvasAppearance) => {
    let opacity = (appearance?.opacity ?? 100) / 100;
    if (frameOpacity.size === 0) return opacity;
    let parent = parents.get(key);
    for (let depth = 0; parent && depth < canvasShapes.length; depth++) {
      opacity *= frameOpacity.get(parent) ?? 1;
      parent = parents.get(parent);
    }
    return opacity;
  };
  return (
    <>
          {canvasShapes.map((shape) => {
            const { id, x, y } = shape;
            const shapeClasses = `pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 ${
              activeTool === "Lasso" && selection.has(`shape:${id}`)
                ? "cursor-crosshair ring-2 ring-sky-500"
                : activeTool === "Frame" || activeTool === "Draw" || activeTool === "Note" || activeTool === "Lasso"
                ? "cursor-crosshair"
                : activeTool === "Erase"
                  ? "cursor-pointer hover:ring-2 hover:ring-rose-500"
                  : movingCanvasItem === `shape:${id}`
                    ? "cursor-grabbing"
                    : selection.has(`shape:${id}`)
                      ? "cursor-move ring-2 ring-sky-500"
                      : "cursor-move"
            }`;
            const positionStyle = {
              left: `calc(50% + ${x}px)`,
              top: `calc(50% + ${y}px)`,
              zIndex: canvasItemZIndex.get(`shape:${id}`) ?? 0,
              clipPath: canvasItemClipPaths.get(`shape:${id}`),
              transform: getCanvasLayerCssTransform(shape),
              ...hiddenStyle(`shape:${id}`),
            };
            const opacity = getOpacity(`shape:${id}`, shape.appearance);

            if (shape.kind === "Link") {
              const safeUrl = getSafeCanvasLinkUrl(shape.url);
              const hostname = safeUrl
                ? new URL(safeUrl).hostname
                : "Invalid saved link";
              const siteIcon = safeUrl
                ? (getCanvasSiteBrandIcon(hostname) ?? (
                    <Globe
                      aria-hidden="true"
                      className="h-[15px] w-[15px] text-black"
                    />
                  ))
                : null;

              return (
                <div
                  key={id}
                  data-canvas-shape-id={id}
                  data-canvas-link-card
                  role="group"
                  aria-label={`Link card: ${hostname}`}
                  className={`${shapeClasses} w-64 rounded-xl border-2 border-black/10 bg-white p-2 text-black shadow-lg backdrop-blur dark:border-white/10 dark:bg-zinc-900/95 dark:text-white`}
                  style={{ ...positionStyle, opacity: opacity < 1 ? opacity : undefined }}
                >
                  {safeUrl ? (
                    <p className="inline-flex rounded text-black hover:opacity-75">
                      <span className="relative flex h-5 w-5 items-center justify-center overflow-hidden">
                        {siteIcon}
                        <span className="sr-only">{hostname}</span>
                      </span>
                    </p>
                  ) : (
                    <span className="block font-semibold text-red-600">
                      Invalid saved link
                    </span>
                  )}

                  <a
                    data-canvas-link-anchor
                    href={safeUrl ?? undefined}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Open ${hostname} in a new tab`}
                    title={hostname}
                    onClick={(event) => event.stopPropagation()}
                    className="text-xs overflow-hidden line-clamp-1 break-words font-semibold leading-tight text-black/50"
                  >
                    {shape.url}
                  </a>
                </div>
              );
            }

            if (shape.kind === "Text") {
              const isEditing = editingCanvasTextId === id;
              const isSelected = selection.has(`shape:${id}`);

              return (
                <div
                  key={id}
                  data-canvas-shape-id={id}
                  data-canvas-text
                  data-canvas-text-editing={isEditing ? "" : undefined}
                  role="group"
                  aria-label={shape.text.trim() ? shape.text : "Text"}
                  className={`${shapeClasses} flex flex-col overflow-visible text-black dark:text-white`}
                  style={{
                    ...positionStyle,
                    width: shape.width,
                    height: Math.max(shape.height, MIN_CANVAS_TEXT_HEIGHT),
                    cursor: isEditing ? "text" : undefined,
                    opacity: opacity < 1 ? opacity : undefined,
                    justifyContent:
                      shape.verticalAlign === "middle"
                        ? "center"
                        : shape.verticalAlign === "bottom"
                          ? "flex-end"
                          : "flex-start",
                  }}
                  onDoubleClick={(event) => {
                    if (isEditing) {
                      event.stopPropagation();
                      return;
                    }
                    if (
                      activeTool !== "Select" &&
                      activeTool !== "Text"
                    ) {
                      return;
                    }
                    event.preventDefault();
                    event.stopPropagation();
                    onCanvasTextEditStart(id);
                  }}
                >
                  <CanvasTextContent
                    shape={shape}
                    isEditing={isEditing}
                    draft={isEditing ? editingCanvasTextDraft : ""}
                    draftRuns={editingCanvasTextRuns}
                    preview={
                      canvasTypographyPreview?.shapeId === id
                        ? canvasTypographyPreview
                        : null
                    }
                    onDraftChange={onCanvasTextDraftChange}
                    onSelectionChange={onCanvasTextSelectionChange}
                    onHeightChange={onCanvasTextHeightChange}
                    onCommit={onCanvasTextEditCommit}
                  />
                  {activeTool === "Select" &&
                    isSelected &&
                    canResize &&
                    !isEditing &&
                    CANVAS_RESIZE_HANDLES.map((handle) => (
                      <button
                        key={handle.id}
                        type="button"
                        aria-label={`Resize text from ${handle.id}`}
                        data-canvas-resize-handle={handle.id}
                        className={`pointer-events-auto absolute z-10 h-2.5 w-2.5 rounded-[1px] border border-white bg-sky-500 p-0 shadow-sm ${handle.position}`}
                        style={{
                          cursor: handle.cursor,
                          width: 8 / canvasZoom,
                          height: 8 / canvasZoom,
                          borderWidth: 1 / canvasZoom,
                        }}
                      />
                    ))}
                </div>
              );
            }

            if (shape.kind === "Frame") {
              return (
                <div
                  key={id}
                  data-canvas-shape-id={id}
                  data-canvas-frame
                  role="group"
                  aria-label={`${shape.name} frame, ${shape.width} by ${shape.height}`}
                  className={`${shapeClasses} box-border text-zinc-500`}
                  style={{
                    ...positionStyle,
                    width: shape.width,
                    height: shape.height,
                  }}
                >
                  <div
                    aria-hidden="true"
                    data-canvas-surface
                    className="pointer-events-none absolute inset-0"
                    style={{
                      ...getSurfaceStyle(shape.appearance, opacity),
                      backgroundColor: shape.fill ?? "#ffffff",
                    }}
                  >
                    <CanvasStrokeOverlay appearance={shape.appearance} />
                  </div>
                  <div
                    className="pointer-events-none absolute left-0 top-0 -translate-y-full pb-1 text-[10px] font-medium text-zinc-400"
                    style={
                      shape.flipX || shape.flipY
                        ? {
                            transform: `scale(${shape.flipX ? -1 : 1}, ${shape.flipY ? -1 : 1})`,
                          }
                        : undefined
                    }
                  >
                    {shape.name} · {shape.width} × {shape.height}
                  </div>
                  {activeTool === "Select" &&
                    selection.has(`shape:${id}`) &&
                    canResize &&
                    CANVAS_RESIZE_HANDLES.map((handle) => (
                      <button
                        key={handle.id}
                        type="button"
                        aria-label={`Resize frame from ${handle.id}`}
                        data-canvas-resize-handle={handle.id}
                        className={`pointer-events-auto absolute z-10 h-2.5 w-2.5 rounded-[1px] border border-white bg-sky-500 p-0 shadow-sm ${handle.position}`}
                        style={{
                          cursor: handle.cursor,
                          width: 8 / canvasZoom,
                          height: 8 / canvasZoom,
                          borderWidth: 1 / canvasZoom,
                        }}
                      />
                    ))}
                </div>
              );
            }

            if (shape.kind === "Drawing" || shape.kind === "Note") {
              const isSelected = selection.has(`shape:${id}`);
              const isEditing = shape.kind === "Note" && editingCanvasTextId === id;
              const handles =
                activeTool === "Select" &&
                isSelected &&
                canResize &&
                !isEditing &&
                CANVAS_RESIZE_HANDLES.map((handle) => (
                  <button
                    key={handle.id}
                    type="button"
                    aria-label={`Resize ${shape.kind.toLowerCase()} from ${handle.id}`}
                    data-canvas-resize-handle={handle.id}
                    className={`pointer-events-auto absolute z-10 rounded-[1px] border border-white bg-sky-500 p-0 shadow-sm ${handle.position}`}
                    style={{
                      cursor: handle.cursor,
                      width: 8 / canvasZoom,
                      height: 8 / canvasZoom,
                      borderWidth: 1 / canvasZoom,
                      ...(shape.kind === "Drawing"
                        ? {
                            [handle.id.includes("w") ? "left" : "right"]: -10 / canvasZoom,
                            [handle.id.includes("n") ? "top" : "bottom"]: -10 / canvasZoom,
                          }
                        : {}),
                    }}
                  />
                ));
              const boxStyle = { ...positionStyle, width: shape.width, height: shape.height };

              if (shape.kind === "Note") {
                return (
                  <div
                    key={id}
                    data-canvas-shape-id={id}
                    data-canvas-note
                    data-canvas-text-editing={isEditing ? "" : undefined}
                    role="group"
                    aria-label={shape.text.trim() ? `Note: ${shape.text}` : "Note"}
                    className={shapeClasses}
                    style={isEditing ? { ...boxStyle, cursor: "text" } : boxStyle}
                    onDoubleClick={(event) => {
                      if (isEditing) event.stopPropagation();
                    }}
                  >
                    <div
                      data-canvas-surface
                      className="absolute inset-0"
                      style={{
                        ...getSurfaceStyle(shape.appearance, opacity),
                        backgroundColor: shape.fill,
                      }}
                    >
                      <CanvasNoteContent
                        note={shape}
                        isEditing={isEditing}
                        draft={isEditing ? editingCanvasTextDraft : ""}
                        draftRuns={editingCanvasTextRuns}
                        preview={canvasTypographyPreview?.shapeId === id ? canvasTypographyPreview : null}
                        onDraftChange={onCanvasTextDraftChange}
                        onSelectionChange={onCanvasTextSelectionChange}
                        onCommit={onCanvasTextEditCommit}
                      />
                      <CanvasStrokeOverlay appearance={shape.appearance} />
                    </div>
                    {handles}
                  </div>
                );
              }

              const path = getCanvasDrawingShapePath(shape);
              const shadow = shape.appearance?.shadow;
              return (
                <div
                  key={id}
                  data-canvas-shape-id={id}
                  data-canvas-drawing
                  role="group"
                  aria-label={shape.path === "closed" ? "Shape" : "Drawing"}
                  className={shapeClasses}
                  style={{ ...boxStyle, pointerEvents: isSelected && !hidden.has(`shape:${id}`) ? undefined : "none" }}
                >
                  <svg
                    data-canvas-surface
                    viewBox={`0 0 ${shape.width} ${shape.height}`}
                    fill="none"
                    aria-hidden="true"
                    className="pointer-events-none block h-full w-full overflow-visible"
                    style={{
                      opacity: opacity < 1 ? opacity : undefined,
                      filter: shadow
                        ? `drop-shadow(${shadow.x}px ${shadow.y}px ${shadow.blur / 2}px ${shadow.color})`
                        : undefined,
                    }}
                  >
                    <path
                      d={path}
                      fill={getCanvasDrawingFill(shape) ?? "none"}
                      stroke={shape.noStroke ? "none" : shape.color}
                      strokeWidth={shape.strokeWidth}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <path
                      data-canvas-drawing-hit
                      d={path}
                      fill={getCanvasDrawingFill(shape) || (shape.path === "closed" && shape.noStroke) ? "transparent" : "none"}
                      stroke="transparent"
                      strokeWidth={Math.max(shape.strokeWidth, 12 / canvasZoom)}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      style={{ pointerEvents: getCanvasDrawingFill(shape) || (shape.path === "closed" && shape.noStroke) ? "all" : "stroke" }}
                    />
                  </svg>
                  {handles}
                  {handles && (
                    <CanvasDrawingPoints
                      shape={shape}
                      handles={drawingPointHandles?.id === id ? drawingPointHandles.handles : getCanvasDrawingHandles(shape)}
                      zoom={canvasZoom}
                    />
                  )}
                </div>
              );
            }

            const width = shape.width ?? 120;
            const height = shape.height ?? 120;
            const geometry = getCanvasShapeGeometry(shape.kind, width, height, shape.appearance);
            const stroke = shape.appearance?.stroke;
            const shadow = shape.appearance?.shadow;
            const paint = {
              fill: shape.fill ?? "currentColor",
              stroke: stroke && stroke.width > 0 ? stroke.color : undefined,
              strokeWidth: stroke && stroke.width > 0 ? stroke.width : undefined,
              strokeLinejoin: "round" as const,
            };
            return (
              <div
                key={id}
                data-canvas-shape-id={id}
                role="group"
                aria-label={`${shape.kind} shape`}
                className={`${shapeClasses} text-zinc-400 dark:text-zinc-500`}
                style={{ ...positionStyle, width, height }}
              >
                <svg
                  data-canvas-surface
                  viewBox={`0 0 ${width} ${height}`}
                  fill="none"
                  className="pointer-events-none block h-full w-full overflow-visible"
                  aria-hidden="true"
                  style={{
                    opacity: opacity < 1 ? opacity : undefined,
                    filter: shadow
                      ? `drop-shadow(${shadow.x}px ${shadow.y}px ${shadow.blur / 2}px ${shadow.color})`
                      : undefined,
                  }}
                >
                  {geometry.kind === "path" ? (
                    <path d={geometry.d} {...paint} />
                  ) : geometry.kind === "ellipse" ? (
                    <ellipse cx={geometry.cx} cy={geometry.cy} rx={geometry.rx} ry={geometry.ry} {...paint} />
                  ) : (
                    <rect
                      x={geometry.x}
                      y={geometry.y}
                      width={geometry.width}
                      height={geometry.height}
                      rx={geometry.radius}
                      {...paint}
                    />
                  )}
                </svg>
                {activeTool === "Select" &&
                  selection.has(`shape:${id}`) &&
                  canResize &&
                  CANVAS_RESIZE_HANDLES.map((handle) => (
                    <button
                      key={handle.id}
                      type="button"
                      aria-label={`Resize shape from ${handle.id}`}
                      data-canvas-resize-handle={handle.id}
                      className={`pointer-events-auto absolute z-10 rounded-[1px] border border-white bg-sky-500 p-0 shadow-sm ${handle.position}`}
                      style={{
                        cursor: handle.cursor,
                        width: 8 / canvasZoom,
                        height: 8 / canvasZoom,
                        borderWidth: 1 / canvasZoom,
                      }}
                    />
                  ))}
              </div>
            );
          })}
          {canvasImages.map((image) => {
            const hasCustomSize = image.width !== null && image.height !== null;
            const isVideo =
              !!image.mimeType && isCanvasVideoType(image.mimeType);
            const isSelected = selection.has(`image:${image.id}`);
            const isPlaying = playingCanvasVideoIds.has(image.id);
            const mediaBox = image.width !== null && image.height !== null
              ? { width: image.width, height: image.height }
              : null;

            // Images: capped to a sensible size unless the user resized them
            const imageSizeStyle = hasCustomSize
              ? {
                  width: "100%",
                  height: "100%",
                  maxWidth: "none",
                  maxHeight: "none",
                  objectFit: "fill" as const,
                }
              : { maxHeight: "32rem", maxWidth: "min(80vw, 32rem)" };

            // Videos: original size, no caps, no letterboxing
            const videoSizeStyle = hasCustomSize
              ? {
                  width: "100%",
                  height: "100%",
                  maxWidth: "none",
                  maxHeight: "none",
                  objectFit: "fill" as const,
                }
              : { maxWidth: "none", maxHeight: "none" };

            return (
              <div
                key={image.id}
                data-canvas-image-id={image.id}
                role="group"
                aria-label={`Image ${image.fileName}`}
                className={`group pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 ${
                  hasCustomSize ? "" : "w-fit"
                } ${
                  activeTool === "Lasso" && isSelected
                    ? "cursor-crosshair ring-2 ring-sky-500"
                    : activeTool === "Frame" || activeTool === "Draw" || activeTool === "Note" || activeTool === "Lasso"
                    ? "cursor-crosshair"
                    : activeTool === "Erase"
                      ? "cursor-pointer hover:ring-2 hover:ring-rose-500"
                      : movingCanvasItem === `image:${image.id}`
                        ? "cursor-grabbing"
                        : isSelected
                          ? "cursor-move ring-2 ring-sky-500"
                          : "cursor-move"
                }`}
                style={{
                  left: `calc(50% + ${image.x}px)`,
                  top: `calc(50% + ${image.y}px)`,
                  width: image.width ?? undefined,
                  height: image.height ?? undefined,
                  zIndex: canvasItemZIndex.get(`image:${image.id}`) ?? 0,
                  clipPath: canvasItemClipPaths.get(`image:${image.id}`),
                  transform: getCanvasLayerCssTransform(image),
                  ...hiddenStyle(`image:${image.id}`),
                }}
              >
                <div
                  data-canvas-surface
                  className={`relative ${hasCustomSize ? "h-full w-full" : "h-fit w-fit"}`}
                  style={getSurfaceStyle(image.appearance, getOpacity(`image:${image.id}`, image.appearance))}
                >
                {!image.signedUrl ? (
                  <div
                    className="flex items-center justify-center bg-zinc-200/80 px-3 text-center text-xs font-semibold text-black/50 dark:bg-zinc-800/80 dark:text-white/50"
                    style={{
                      ...(hasCustomSize
                        ? { width: "100%", height: "100%" }
                        : { width: 192, height: 128 }),
                      borderRadius: getCanvasRadiusCss(image.appearance),
                    }}
                  >
                    Preview unavailable
                  </div>
                ) : isVideo ? (
                  <div
                    className={`relative ${hasCustomSize ? "h-full w-full" : "h-fit w-fit"}`}
                  >
                    <CanvasMediaSurface id={image.id} appearance={image.appearance} box={mediaBox} loadSource={() => loadCanvasMedia(image)}>
                    {({ style, onMediaLoad }) => (
                    <video
                      src={image.signedUrl}
                      aria-label={image.fileName}
                      draggable={false}
                      controls={false}
                      playsInline
                      loop
                      muted
                      autoPlay={canvasVideoAutoplay}
                      preload={isSelected ? "auto" : "metadata"}
                      onMouseEnter={onVideoMouseEnter}
                      onMouseLeave={onVideoMouseLeave}
                      onPlay={() =>
                        onVideoPlayingStateChange(image.id, true)
                      }
                      onPause={() =>
                        onVideoPlayingStateChange(image.id, false)
                      }
                      className="pointer-events-auto block h-auto w-auto"
                      onLoadedMetadata={onMediaLoad}
                      style={{ ...videoSizeStyle, borderRadius: getCanvasRadiusCss(image.appearance), ...style }}
                    />
                    )}
                    </CanvasMediaSurface>
                    <button
                      type="button"
                      aria-label={
                        isPlaying
                          ? `Pause ${image.fileName}`
                          : `Play ${image.fileName}`
                      }
                      title={isPlaying ? "Pause" : "Play"}
                      onPointerDown={(event) => event.stopPropagation()}
                      onClick={onVideoPlaybackToggle}
                      className="absolute bottom-2 right-2 flex h-6 w-6 items-center justify-center rounded-full bg-black/70 text-white shadow-lg transition hover:bg-black/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                    >
                      {isPlaying ? (
                        <Pause size={12} fill="currentColor" />
                      ) : (
                        <Play size={12} fill="currentColor" />
                      )}
                    </button>
                  </div>
                ) : (
                  <CanvasMediaSurface id={image.id} appearance={image.appearance} box={mediaBox} loadSource={() => loadCanvasMedia(image)}>
                  {({ style, onMediaLoad }) => (
                  <NextImage
                    src={image.signedUrl}
                    alt={image.fileName}
                    width={1}
                    height={1}
                    unoptimized
                    draggable={false}
                    loading="lazy"
                    decoding="async"
                    className="pointer-events-none block h-auto w-auto bg-zinc-200/80 object-contain dark:bg-zinc-800/80"
                    onLoad={onMediaLoad}
                    style={{ ...imageSizeStyle, borderRadius: getCanvasRadiusCss(image.appearance), ...style }}
                  />
                  )}
                  </CanvasMediaSurface>
                )}
                <CanvasStrokeOverlay appearance={image.appearance} />
                </div>

                {activeTool === "Select" &&
                  isSelected &&
                  canResize &&
                  CANVAS_RESIZE_HANDLES.map((handle) => (
                    <button
                      key={handle.id}
                      type="button"
                      aria-label={`Resize image from ${handle.id}`}
                      data-canvas-resize-handle={handle.id}
                      className={`pointer-events-auto absolute z-10 rounded-[1px] border border-white bg-sky-500 p-0 shadow-sm ${handle.position}`}
                      style={{
                        cursor: handle.cursor,
                        width: 8 / canvasZoom,
                        height: 8 / canvasZoom,
                        borderWidth: 1 / canvasZoom,
                      }}
                    />
                  ))}

                <span
                  className="pointer-events-none absolute hidden left-0 top-full mt-1 hidden truncate text-[11px] font-semibold text-black/60 dark:text-zinc-300"
                  style={{ maxWidth: image.width ?? "min(80vw, 32rem)" }}
                >
                  {image.fileName}
                </span>
              </div>
            );
          })}
          {drawingPreview && (
            <svg
              aria-hidden="true"
              width="1"
              height="1"
              fill="none"
              className="pointer-events-none absolute left-1/2 top-1/2 overflow-visible"
              style={{ zIndex: 2147483000 }}
            >
              <path
                d={getCanvasDrawingPath(drawingPreview.points)}
                stroke={drawingPreview.color}
                strokeWidth={drawingPreview.strokeWidth}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          )}
          {penPreview && (
            <svg
              data-canvas-pen-preview
              aria-hidden="true"
              width="1"
              height="1"
              fill="none"
              className="pointer-events-none absolute left-1/2 top-1/2 overflow-visible"
              style={{ zIndex: 2147483000 }}
            >
              <path
                d={getCanvasPenPath(
                  penPreview.cursor && !penPreview.closing
                    ? [...penPreview.points, penPreview.cursor]
                    : penPreview.points,
                  penPreview.closing,
                )}
                fill={penPreview.closing ? penPreview.color : "none"}
                fillOpacity={0.35}
                stroke={penPreview.color}
                strokeWidth={penPreview.strokeWidth}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {penPreview.points.map((point, index) => (
                <circle
                  key={index}
                  cx={point.x}
                  cy={point.y}
                  r={(index === 0 && penPreview.closing ? 6 : 4) / canvasZoom}
                  fill={index === 0 && penPreview.closing ? "#0ea5e9" : "#ffffff"}
                  stroke="#0ea5e9"
                  strokeWidth={1.5 / canvasZoom}
                />
              ))}
            </svg>
          )}
          {lassoPreview && lassoPreview.length > 1 && (
            <svg
              data-canvas-lasso
              aria-hidden="true"
              width="1"
              height="1"
              className="pointer-events-none absolute left-1/2 top-1/2 overflow-visible"
              style={{ zIndex: 2147483000 }}
            >
              <path
                d={getCanvasPenPath(lassoPreview, true)}
                fill="rgb(14 165 233 / 0.08)"
                stroke="#0ea5e9"
                strokeWidth={1.5 / canvasZoom}
                strokeDasharray={`${5 / canvasZoom} ${4 / canvasZoom}`}
                strokeLinejoin="round"
              />
            </svg>
          )}
          {marqueePreview && (
            <div
              data-canvas-marquee
              aria-hidden="true"
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 border-solid border-sky-500 bg-sky-500/10"
              style={{
                left: `calc(50% + ${marqueePreview.x}px)`,
                top: `calc(50% + ${marqueePreview.y}px)`,
                width: marqueePreview.width,
                height: marqueePreview.height,
                borderWidth: 1 / canvasZoom,
                zIndex: 2147483000,
              }}
            />
          )}
          {frameDrawPreview && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 border-2 border-dashed border-sky-500 bg-sky-500/5"
              style={{
                left: `calc(50% + ${frameDrawPreview.x}px)`,
                top: `calc(50% + ${frameDrawPreview.y}px)`,
                width: frameDrawPreview.width,
                height: frameDrawPreview.height,
              }}
            />
          )}
    </>
  );
}
