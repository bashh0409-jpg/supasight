"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type SyntheticEvent } from "react";
import {
  getCanvasGradeFilter,
  getCanvasImagePlacement,
  getCanvasRadiusCss,
  type CanvasAppearance,
  type CanvasGrade,
} from "@/lib/canvas-appearance";
import {
  applyCanvasGrade,
  CANVAS_GRAIN_SIZE,
  getCanvasGrainAlpha,
  getCanvasGrainTile,
  getCanvasVignette,
  hasCanvasHsl,
} from "@/lib/canvas-media-render";
import { useCanvasGradeCompare } from "../components/sidebar/styles/media/grade-compare";
import { useCanvasVideoClip } from "./canvas-video-playback";

type Size = { width: number; height: number };
type Media = HTMLImageElement | HTMLVideoElement;

export function getCanvasGradeFilterId(id: string) {
  return `canvas-grade-${id.replace(/[^\w-]/g, "")}`;
}

let grainUrl: string | null = null;
function getGrainUrl() {
  if (grainUrl) return grainUrl;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = CANVAS_GRAIN_SIZE;
  const context = canvas.getContext("2d")!;
  const data = context.createImageData(CANVAS_GRAIN_SIZE, CANVAS_GRAIN_SIZE);
  getCanvasGrainTile().forEach((value, index) => {
    data.data.set([value, value, value, 255], index * 4);
  });
  context.putImageData(data, 0, 0);
  grainUrl = canvas.toDataURL();
  return grainUrl;
}

function readPixels(source: CanvasImageSource, size: Size, max: number) {
  const scale = Math.min(1, max / Math.max(size.width, size.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(size.width * scale));
  canvas.height = Math.max(1, Math.round(size.height * scale));
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  return context.getImageData(0, 0, canvas.width, canvas.height);
}

function paint(canvas: HTMLCanvasElement, pixels: ImageData, grade: CanvasGrade) {
  canvas.width = pixels.width;
  canvas.height = pixels.height;
  const copy = new ImageData(new Uint8ClampedArray(pixels.data), pixels.width, pixels.height);
  applyCanvasGrade(copy.data, grade);
  canvas.getContext("2d")!.putImageData(copy, 0, 0);
}

function HslCanvas({
  media,
  source,
  grade,
  loadSource,
  style,
  onReady,
}: {
  media: Media;
  source: Size;
  grade: CanvasGrade;
  loadSource?: () => Promise<Blob>;
  style: CSSProperties;
  onReady: (ready: boolean) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [pixels, setPixels] = useState<ImageData | null>(null);
  const [video, setVideo] = useState<HTMLVideoElement | null>(null);
  const loadRef = useRef(loadSource);
  useEffect(() => {
    loadRef.current = loadSource;
  });
  const src = media.currentSrc || media.src;

  useEffect(() => {
    let cancelled = false;
    let objectUrl: string | null = null;
    let clone: HTMLVideoElement | null = null;
    const isVideo = media instanceof HTMLVideoElement;
    const load = async () => {
      try {
        const direct = readPixels(media, source, isVideo ? 480 : 1024);
        if (isVideo) setVideo(media);
        else setPixels(direct);
        return;
      } catch {
        // Cross-origin media has to be read from a downloaded copy.
      }
      const blob = await loadRef.current?.();
      if (!blob || cancelled) return;
      if (isVideo) {
        objectUrl = URL.createObjectURL(blob);
        clone = document.createElement("video");
        clone.muted = true;
        clone.playsInline = true;
        clone.preload = "auto";
        clone.src = objectUrl;
        await new Promise<void>((resolve, reject) => {
          clone!.onloadeddata = () => resolve();
          clone!.onerror = () => reject(new Error("Could not read the video."));
        });
        if (!cancelled) setVideo(clone);
        return;
      }
      const bitmap = await createImageBitmap(blob);
      if (!cancelled) setPixels(readPixels(bitmap, bitmap, 1024));
      bitmap.close();
    };
    load().catch(() => {
      if (!cancelled) onReady(false);
    });
    return () => {
      cancelled = true;
      onReady(false);
      if (clone) {
        clone.removeAttribute("src");
        clone.load();
      }
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [media, src, source.width, source.height]);

  const gradeKey = JSON.stringify(grade);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !pixels) return;
    const frame = requestAnimationFrame(() => {
      paint(canvas, pixels, JSON.parse(gradeKey));
      onReady(true);
    });
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pixels, gradeKey]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !video || !(media instanceof HTMLVideoElement)) return;
    const current: CanvasGrade = JSON.parse(gradeKey);
    let frame = 0;
    let last = -1;
    let lastPaint = 0;
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (now - lastPaint < 66 || media.currentTime === last) return;
      if (video !== media && Math.abs(video.currentTime - media.currentTime) > 0.05) {
        if (!video.seeking) video.currentTime = media.currentTime;
        return;
      }
      if (video.readyState < 2) return;
      last = media.currentTime;
      lastPaint = now;
      paint(canvas, readPixels(video, source, 480), current);
      onReady(true);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [video, media, gradeKey, source.width, source.height]);

  return <canvas ref={canvasRef} aria-hidden="true" data-canvas-hsl className="pointer-events-none absolute" style={style} />;
}

export default function CanvasMediaSurface({
  id,
  appearance,
  box,
  loadSource,
  children,
}: {
  id: string;
  appearance: CanvasAppearance | undefined;
  box: Size | null;
  loadSource?: () => Promise<Blob>;
  children: (media: {
    style: CSSProperties;
    onMediaLoad: (event: SyntheticEvent<Media>) => void;
  }) => ReactNode;
}) {
  const [source, setSource] = useState<Size | null>(null);
  const [media, setMedia] = useState<Media | null>(null);
  const [hslReady, setHslReady] = useState(false);
  useCanvasVideoClip(media instanceof HTMLVideoElement ? media : null, appearance?.video);
  const comparing = useCanvasGradeCompare(id);
  const activeGrade = comparing ? undefined : appearance?.grade;
  const grade = getCanvasGradeFilter(activeGrade);
  const filterId = getCanvasGradeFilterId(id);
  const hsl = hasCanvasHsl(appearance?.grade) && media !== null && source !== null;
  const showHsl = hsl && hslReady && !comparing;
  const filter = grade && !showHsl ? `url(#${filterId})` : undefined;
  const onMediaLoad = (event: SyntheticEvent<Media>) => {
    const element = event.currentTarget;
    const width = element instanceof HTMLVideoElement ? element.videoWidth : element.naturalWidth;
    const height = element instanceof HTMLVideoElement ? element.videoHeight : element.naturalHeight;
    if (width > 0 && height > 0) {
      setMedia(element);
      if (source?.width !== width || source?.height !== height) setSource({ width, height });
    }
  };
  const filterDef = grade && !showHsl && (
    <svg aria-hidden="true" width="0" height="0" className="pointer-events-none absolute">
      <filter id={filterId} colorInterpolationFilters="sRGB">
        <feComponentTransfer>
          <feFuncR type="table" tableValues={grade.tables[0]} />
          <feFuncG type="table" tableValues={grade.tables[1]} />
          <feFuncB type="table" tableValues={grade.tables[2]} />
        </feComponentTransfer>
        <feColorMatrix type="matrix" values={grade.matrix} />
      </filter>
    </svg>
  );
  const data = appearance && (appearance.fit || appearance.crop || appearance.grade)
    ? JSON.stringify({ fit: appearance.fit, crop: appearance.crop, grade: appearance.grade })
    : undefined;

  const placement = box && (appearance?.fit || appearance?.crop)
    ? getCanvasImagePlacement(box, source ?? box, appearance)
    : null;
  const visible = placement?.visible ?? { x: 0, y: 0, width: 0, height: 0 };
  const image = placement?.image ?? visible;
  const radius = getCanvasRadiusCss(appearance);
  const vignette = getCanvasVignette(activeGrade);
  const grain = getCanvasGrainAlpha(activeGrade);
  const effectArea: CSSProperties = placement
    ? {
        left: Math.max(0, -visible.x),
        top: Math.max(0, -visible.y),
        width: Math.min(box!.width, visible.x + visible.width) - Math.max(0, visible.x),
        height: Math.min(box!.height, visible.y + visible.height) - Math.max(0, visible.y),
      }
    : { inset: 0, borderRadius: radius };
  const mediaStyle: CSSProperties = placement
    ? {
        position: "absolute",
        left: image.x - visible.x,
        top: image.y - visible.y,
        width: image.width,
        height: image.height,
        maxWidth: "none",
        maxHeight: "none",
        objectFit: "fill",
        borderRadius: 0,
      }
    : { inset: 0, width: "100%", height: "100%", borderRadius: radius };
  return (
    <div
      data-canvas-media-style={data}
      className={placement ? "absolute inset-0 overflow-hidden" : grain > 0 && box ? "relative isolate h-full w-full" : "contents"}
      style={placement ? { borderRadius: radius, isolation: grain > 0 ? "isolate" : undefined } : undefined}
    >
      {filterDef}
      <div
        className={placement ? "absolute overflow-hidden" : "contents"}
        style={placement ? { left: visible.x, top: visible.y, width: visible.width, height: visible.height } : undefined}
      >
        {children({
          style: {
            ...(placement ? mediaStyle : {}),
            filter,
            ...(showHsl ? { opacity: 0 } : {}),
          },
          onMediaLoad,
        })}
        {hsl && (
          <HslCanvas
            media={media}
            source={source}
            grade={appearance!.grade!}
            loadSource={loadSource}
            style={{ ...mediaStyle, opacity: showHsl ? 1 : 0 }}
            onReady={setHslReady}
          />
        )}
        {vignette && (
          <span
            aria-hidden="true"
            data-canvas-vignette
            className="pointer-events-none absolute"
            style={{
              ...effectArea,
              background: `radial-gradient(ellipse farthest-corner, transparent ${vignette.inner * 100}%, rgba(${vignette.channel},${vignette.channel},${vignette.channel},${vignette.alpha}) 100%)`,
            }}
          />
        )}
        {grain > 0 && (
          <span
            aria-hidden="true"
            data-canvas-grain
            className="pointer-events-none absolute"
            style={{
              ...effectArea,
              backgroundImage: `url(${getGrainUrl()})`,
              backgroundSize: `${CANVAS_GRAIN_SIZE}px ${CANVAS_GRAIN_SIZE}px`,
              mixBlendMode: "overlay",
              opacity: grain,
            }}
          />
        )}
      </div>
    </div>
  );
}
