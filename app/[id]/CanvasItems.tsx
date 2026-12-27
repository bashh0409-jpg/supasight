"use client";

import type { MouseEvent as ReactMouseEvent } from "react";
import { Globe, Pause, Play } from "lucide-react";
import NextImage from "next/image";

import {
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

type CanvasItemsProps = {
  activeTool: string;
  canvasImages: CanvasImage[];
  canvasItemClipPaths: Map<string, string>;
  canvasItemZIndex: Map<string, number>;
  canvasShapes: CanvasShape[];
  canvasVideoAutoplay: boolean;
  canvasZoom: number;
  frameDrawPreview: CanvasFrameBounds | null;
  movingCanvasItem: string | null;
  playingCanvasVideoIds: Set<string>;
  selectedCanvasItem: string | null;
  onImageDetails: (image: CanvasImage) => void;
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
  movingCanvasItem,
  playingCanvasVideoIds,
  selectedCanvasItem,
  onImageDetails,
  onVideoMouseEnter,
  onVideoMouseLeave,
  onVideoPlaybackToggle,
  onVideoPlayingStateChange,
}: CanvasItemsProps) {
  return (
    <>
          {canvasShapes.map((shape) => {
            const { id, x, y } = shape;
            const shapeClasses = `pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 ${
              activeTool === "Frame"
                ? "cursor-crosshair"
                : activeTool === "Erase"
                  ? "cursor-pointer hover:ring-2 hover:ring-rose-500"
                  : movingCanvasItem === `shape:${id}`
                    ? "cursor-grabbing"
                    : selectedCanvasItem === `shape:${id}`
                      ? "cursor-move ring-2 ring-sky-500"
                      : "cursor-move"
            }`;
            const positionStyle = {
              left: `calc(50% + ${x}px)`,
              top: `calc(50% + ${y}px)`,
              zIndex: canvasItemZIndex.get(`shape:${id}`) ?? 0,
              clipPath: canvasItemClipPaths.get(`shape:${id}`),
            };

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
                  style={positionStyle}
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

            if (shape.kind === "Frame") {
              return (
                <div
                  key={id}
                  data-canvas-shape-id={id}
                  data-canvas-frame
                  role="group"
                  aria-label={`${shape.name} frame, ${shape.width} by ${shape.height}`}
                  className={`${shapeClasses} box-border bg-white text-zinc-500`}
                  style={{
                    ...positionStyle,
                    width: shape.width,
                    height: shape.height,
                    backgroundColor: shape.fill ?? "#ffffff",
                  }}
                >
                  <div className="pointer-events-none absolute left-0 top-0 -translate-y-full pb-1 text-[10px] font-medium text-zinc-400">
                    {shape.name} · {shape.width} × {shape.height}
                  </div>
                  {activeTool === "Select" &&
                    selectedCanvasItem === `shape:${id}` &&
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

            return (
              <div
                key={id}
                data-canvas-shape-id={id}
                role="img"
                aria-label={`${shape.kind} shape`}
                className={`${shapeClasses} h-[120px] w-[120px] text-zinc-400 dark:text-zinc-500`}
                style={positionStyle}
              >
                <svg
                  viewBox="0 0 120 120"
                  fill="none"
                  className="h-full w-full"
                  aria-hidden="true"
                >
                  {shape.kind === "Triangle" ? (
                    <polygon points="60,4 116,112 4,112" fill="currentColor" />
                  ) : shape.kind === "Square" ? (
                    <rect
                      x="4"
                      y="4"
                      width="112"
                      height="112"
                      fill="currentColor"
                    />
                  ) : shape.kind === "Circle" ? (
                    <circle cx="60" cy="60" r="56" fill="currentColor" />
                  ) : (
                    <rect
                      x="4"
                      y="56"
                      width="112"
                      height="8"
                      fill="currentColor"
                    />
                  )}
                </svg>
              </div>
            );
          })}
          {canvasImages.map((image) => {
            const hasCustomSize = image.width !== null && image.height !== null;
            const isVideo =
              !!image.mimeType && isCanvasVideoType(image.mimeType);
            const isSelected = selectedCanvasItem === `image:${image.id}`;
            const isPlaying = playingCanvasVideoIds.has(image.id);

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
                  activeTool === "Frame"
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
                }}
                title="Right-click to view image details"
                onContextMenu={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  onImageDetails(image);
                }}
              >
                {!image.signedUrl ? (
                  <div
                    className="flex items-center justify-center bg-zinc-200/80 px-3 text-center text-xs font-semibold text-black/50 dark:bg-zinc-800/80 dark:text-white/50"
                    style={
                      hasCustomSize
                        ? { width: "100%", height: "100%" }
                        : { width: 192, height: 128 }
                    }
                  >
                    Preview unavailable
                  </div>
                ) : isVideo ? (
                  <div
                    className={`relative ${hasCustomSize ? "h-full w-full" : "h-fit w-fit"}`}
                  >
                    <video
                      src={image.signedUrl}
                      aria-label={image.fileName}
                      draggable={false}
                      controls={false}
                      playsInline
                      loop
                      muted
                      autoPlay={canvasVideoAutoplay}
                      preload="metadata"
                      onMouseEnter={onVideoMouseEnter}
                      onMouseLeave={onVideoMouseLeave}
                      onPlay={() =>
                        onVideoPlayingStateChange(image.id, true)
                      }
                      onPause={() =>
                        onVideoPlayingStateChange(image.id, false)
                      }
                      className="pointer-events-auto block h-auto w-auto"
                      style={videoSizeStyle}
                    />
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
                    style={imageSizeStyle}
                  />
                )}

                {activeTool === "Select" &&
                  isSelected &&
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
