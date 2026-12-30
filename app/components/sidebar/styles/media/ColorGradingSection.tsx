"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Eye } from "lucide-react";
import {
  CANVAS_GRADE_FIELDS,
  CANVAS_CURVE_CHANNELS,
  CANVAS_HSL_BANDS,
  CANVAS_HSL_CHANNELS,
  CANVAS_HSL_FIELDS,
  EMPTY_CANVAS_CROP,
  getCanvasGradeRange,
  getCanvasImagePlacement,
  type CanvasAppearanceUpdate,
  type CanvasCrop,
  type CanvasGrade,
  type CanvasGradeCurveChannel,
  type CanvasGradeCurvePoint,
  type CanvasGradeField,
  type CanvasGradeWheel,
  type CanvasHslBand,
  type CanvasImageFit,
} from "@/lib/canvas-appearance";
import { applyCanvasGrade } from "@/lib/canvas-media-render";
import type { AppearanceSettings } from "../../types";
import { AppearanceField } from "../appearance/AppearanceSection";
import SelectField from "../controls/SelectField";
import StyleField from "../controls/StyleField";
import StyleSection from "../StyleSection";
import { ResetButton } from "./MediaSections";
import { setCanvasGradeCompare } from "./grade-compare";

const PRESETS: { value: string; label: string; grade: CanvasGrade }[] = [
  { value: "none", label: "Original", grade: {} },
  { value: "warm", label: "Warm", grade: { temperature: 35, saturation: 10, contrast: 8 } },
  { value: "cool", label: "Cool", grade: { temperature: -35, saturation: -5, contrast: 8 } },
  { value: "vivid", label: "Vivid", grade: { saturation: 35, contrast: 18, shadows: 10 } },
  { value: "cinematic", label: "Cinematic", grade: { contrast: 15, saturation: -10, liftX: -40, liftY: -40, gainX: 35, gainY: 55 } },
  { value: "film", label: "Film", grade: { contrast: -10, saturation: -20, temperature: 15, fade: 30, highlights: -15 } },
  { value: "mono", label: "Mono", grade: { saturation: -100, contrast: 15 } },
];

const WHEELS: { wheel: CanvasGradeWheel; label: string; hint: string }[] = [
  { wheel: "lift", label: "Lift", hint: "Shadows" },
  { wheel: "gamma", label: "Gamma", hint: "Midtones" },
  { wheel: "gain", label: "Gain", hint: "Highlights" },
];

const TABS = ["Wheels", "Tone", "Color"] as const;
type Tab = (typeof TABS)[number];

const TAB_FIELDS: Record<Exclude<Tab, "Wheels">, CanvasGradeField[]> = {
  Tone: ["exposure", "brightness", "contrast", "highlights", "shadows", "fade", "vignette", "grain"],
  Color: ["temperature", "tint", "saturation", "hue"],
};

const TRACKS: Partial<Record<CanvasGradeField, string>> = {
  temperature: "linear-gradient(to right, #3b82f6, #d4d4d8, #f59e0b)",
  tint: "linear-gradient(to right, #22c55e, #d4d4d8, #d946ef)",
  saturation: "linear-gradient(to right, #737373, #ef4444)",
  hue: "linear-gradient(to right, #0ff, #00f, #f0f, #f00, #ff0, #0f0, #0ff)",
};

const SLIDER =
  "h-1 min-w-0 cursor-pointer appearance-none rounded-full bg-white/15 [&::-moz-range-thumb]:h-2.5 [&::-moz-range-thumb]:w-2.5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-white [&::-webkit-slider-thumb]:h-2.5 [&::-webkit-slider-thumb]:w-2.5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:shadow";

const WHEEL_BACKGROUND =
  "radial-gradient(circle closest-side, #2a2a2a 0%, rgba(42,42,42,0.85) 35%, rgba(42,42,42,0.15) 100%), conic-gradient(#ff3b3b, #ffd23b, #3bff5a, #3bfff0, #3b5bff, #f03bff, #ff3b3b)";

function clampWheel(x: number, y: number) {
  const length = Math.max(100, Math.hypot(x, y));
  return { x: Math.round((x / length) * 100), y: Math.round((y / length) * 100) };
}

function ColorWheel({
  wheel,
  label,
  hint,
  grade,
  onChange,
}: {
  wheel: CanvasGradeWheel;
  label: string;
  hint: string;
  grade: CanvasGrade;
  onChange: (grade: CanvasGrade) => void;
}) {
  const xKey = `${wheel}X` as const;
  const yKey = `${wheel}Y` as const;
  const x = grade[xKey] ?? 0;
  const y = grade[yKey] ?? 0;
  const level = grade[wheel] ?? 0;
  const move = (nextX: number, nextY: number) => {
    const next = clampWheel(nextX, nextY);
    onChange({ [xKey]: next.x, [yKey]: next.y });
  };
  const point = (event: PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const radius = rect.width / 2;
    move(((event.clientX - rect.left - radius) / radius) * 100, ((radius - (event.clientY - rect.top)) / radius) * 100);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? 10 : 2;
    const offsets: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, step],
      ArrowDown: [0, -step],
    };
    const offset = offsets[event.key];
    if (offset) {
      event.preventDefault();
      move(x + offset[0], y + offset[1]);
    } else if (event.key === "Backspace" || event.key === "Delete") {
      event.preventDefault();
      move(0, 0);
    }
  };

  return (
    <div className="flex min-w-0 flex-col items-center gap-1.5">
      <button
        type="button"
        title={`Reset ${label}`}
        aria-label={`Reset ${label}`}
        onClick={() => onChange({ [xKey]: 0, [yKey]: 0, [wheel]: 0 })}
        className="flex flex-col items-center rounded px-1 text-white outline-none hover:bg-white/10 focus-visible:bg-white/10"
      >
        <span>{label}</span>
        <span className="text-[9px] text-white/45">{hint}</span>
      </button>
      <div
        role="slider"
        tabIndex={0}
        aria-label={`${label} color wheel`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(Math.hypot(x, y))}
        aria-valuetext={`${x}, ${y}`}
        title="Drag to tint. Double-click to reset."
        data-grade-wheel={wheel}
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          event.preventDefault();
          event.currentTarget.setPointerCapture(event.pointerId);
          point(event);
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) point(event);
        }}
        onDoubleClick={() => move(0, 0)}
        onKeyDown={onKeyDown}
        className="relative aspect-square w-full max-w-20 cursor-crosshair touch-none rounded-full outline-none ring-1 ring-white/15 focus-visible:ring-white/60"
        style={{ background: WHEEL_BACKGROUND }}
      >
        <span aria-hidden="true" className="pointer-events-none absolute inset-x-1 top-1/2 h-px bg-white/10" />
        <span aria-hidden="true" className="pointer-events-none absolute inset-y-1 left-1/2 w-px bg-white/10" />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow"
          style={{ left: `${50 + x * 0.44}%`, top: `${50 - y * 0.44}%` }}
        />
      </div>
      <input
        type="range"
        aria-label={`${label} level`}
        title={`${label} brightness. Double-click to reset.`}
        min={-100}
        max={100}
        step={1}
        value={level}
        onChange={(event) => onChange({ [wheel]: Number(event.target.value) })}
        onDoubleClick={() => onChange({ [wheel]: 0 })}
        className={`${SLIDER} w-full`}
      />
      <AppearanceField label={`${label} level value`} min={-100} max={100} value={level} onChange={(next) => onChange({ [wheel]: next })} />
    </div>
  );
}

function GradeSlider({
  label,
  name = label,
  value,
  min = -100,
  max = 100,
  track,
  onChange,
}: {
  label: string;
  name?: string;
  value: number;
  min?: number;
  max?: number;
  track?: string;
  onChange: (value: number) => void;
}) {
  return (
    <div className="flex w-full items-center gap-2">
      <span className="w-18 flex-none">{label}</span>
      <input
        type="range"
        aria-label={name}
        title="Double-click to reset"
        min={min}
        max={max}
        step={1}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        onDoubleClick={() => onChange(0)}
        className={`${SLIDER} flex-1`}
        style={track ? { background: track } : undefined}
      />
      <div className="w-11 flex-none">
        <AppearanceField label={`${name} value`} min={min} max={max} value={value} onChange={onChange} />
      </div>
    </div>
  );
}

const HSL_LABELS = { Hue: "Hue", Sat: "Saturation", Lum: "Luminance" } as const;

function HslMixer({ grade, onChange }: { grade: CanvasGrade; onChange: (grade: CanvasGrade) => void }) {
  const [bandId, setBandId] = useState<CanvasHslBand>("red");
  const band = CANVAS_HSL_BANDS.find((item) => item.id === bandId)!;
  const edited = CANVAS_HSL_FIELDS.some((field) => grade[field]);
  const tracks = {
    Hue: `linear-gradient(to right, hsl(${band.hue - 30} 80% 55%), hsl(${band.hue} 80% 55%), hsl(${band.hue + 30} 80% 55%))`,
    Sat: `linear-gradient(to right, #737373, ${band.color})`,
    Lum: `linear-gradient(to right, hsl(${band.hue} 60% 15%), ${band.color}, hsl(${band.hue} 80% 85%))`,
  };
  return (
    <div className="mt-2 flex w-full flex-col gap-2 border-t border-white/10 pt-3">
      <div className="flex w-full items-center justify-between">
        <span>HSL mixer <span className="text-white/45">{band.label}</span></span>
        <ResetButton
          label="Reset HSL mixer"
          disabled={!edited}
          onClick={() => onChange(Object.fromEntries(CANVAS_HSL_FIELDS.map((field) => [field, 0])))}
        />
      </div>
      <div role="group" aria-label="HSL color" className="flex w-full justify-between">
        {CANVAS_HSL_BANDS.map((item) => {
          const active = item.id === bandId;
          const changed = CANVAS_HSL_CHANNELS.some((channel) => grade[`${item.id}${channel}`]);
          return (
            <button
              key={item.id}
              type="button"
              aria-label={item.label}
              aria-pressed={active}
              title={item.label}
              onClick={() => setBandId(item.id)}
              className={`relative flex h-6 w-6 items-center justify-center rounded-full outline-none transition-colors hover:bg-white/10 focus-visible:bg-white/15 ${active ? "ring-1 ring-white" : ""}`}
            >
              <span className="h-3.5 w-3.5 rounded-full" style={{ background: item.color }} />
              {changed && <span aria-hidden="true" className="absolute -bottom-1 h-1 w-1 rounded-full bg-sky-400" />}
            </button>
          );
        })}
      </div>
      {CANVAS_HSL_CHANNELS.map((channel) => {
        const field = `${band.id}${channel}` as const;
        return (
          <div key={field} data-hsl-channel={channel} className="w-full">
            <GradeSlider label={HSL_LABELS[channel]} name={`${band.label} ${HSL_LABELS[channel].toLowerCase()}`} value={grade[field] ?? 0} track={tracks[channel]} onChange={(next) => onChange({ [field]: next })} />
          </div>
        );
      })}
    </div>
  );
}

const CURVE_COLORS: Record<CanvasGradeCurveChannel, string> = {
  luma: "#f4f4f5",
  red: "#f87171",
  green: "#4ade80",
  blue: "#60a5fa",
};

const CURVE_LABELS: Record<CanvasGradeCurveChannel, string> = {
  luma: "Luma",
  red: "Red",
  green: "Green",
  blue: "Blue",
};

type HistogramBins = { red: number[]; green: number[]; blue: number[]; luma: number[] };
const HISTOGRAM_LOADING_MESSAGE = "Reading selected media…";
type HistogramState = {
  bins: HistogramBins | null;
  message: string | null;
  shadowClip: boolean;
  highlightClip: boolean;
};
type HistogramSample = { pixels: number; shadow: number; highlight: number };
type HistogramRegion = { sx: number; sy: number; sw: number; sh: number };
const HISTOGRAM_BIN_COUNT = 64;
const HISTOGRAM_CLIP_RATIO = 0.005;

type HistogramSource = {
  image?: ImageBitmap;
  video?: HTMLVideoElement;
  objectUrl?: string;
};

function findCanvasMedia(id: string) {
  const container = document.querySelector<HTMLElement>(
    `[data-canvas-image-id="${CSS.escape(id)}"]`,
  );
  return container?.querySelector<HTMLImageElement | HTMLVideoElement>("img, video") ?? null;
}

function waitForMedia(media: HTMLMediaElement, event: "loadeddata" | "seeked") {
  if (event === "loadeddata" && media.readyState >= 2) return Promise.resolve();
  return new Promise<void>((resolve, reject) => {
    const done = () => {
      media.removeEventListener(event, done);
      media.removeEventListener("error", fail);
      resolve();
    };
    const fail = () => {
      media.removeEventListener(event, done);
      media.removeEventListener("error", fail);
      reject(new Error("Could not read the media."));
    };
    media.addEventListener(event, done);
    media.addEventListener("error", fail);
  });
}

async function seekHistogramVideo(video: HTMLVideoElement, time: number) {
  if (video.readyState < 2) await waitForMedia(video, "loadeddata");
  const duration = Number.isFinite(video.duration) ? video.duration : time;
  const target = Math.min(Math.max(0, time), Math.max(0, duration - 0.001));
  if (Math.abs(video.currentTime - target) < 0.04) return;
  video.currentTime = target;
  await waitForMedia(video, "seeked");
}

function readHistogramAppearance(
  id: string,
  fallback: { crop: CanvasCrop; fit: CanvasImageFit },
) {
  const container = document.querySelector<HTMLElement>(
    `[data-canvas-image-id="${CSS.escape(id)}"]`,
  );
  const raw = container
    ?.querySelector("[data-canvas-media-style]")
    ?.getAttribute("data-canvas-media-style");
  let crop = fallback.crop;
  let fit: CanvasImageFit | undefined = fallback.fit;
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as { crop?: CanvasCrop; fit?: CanvasImageFit };
      crop = parsed.crop ?? EMPTY_CANVAS_CROP;
      fit = parsed.fit;
    } catch {
      crop = fallback.crop;
      fit = fallback.fit;
    }
  } else if (container) {
    crop = EMPTY_CANVAS_CROP;
    fit = undefined;
  }
  const box =
    container && container.clientWidth > 0 && container.clientHeight > 0
      ? { width: container.clientWidth, height: container.clientHeight }
      : null;
  return { crop, fit, box };
}

function getHistogramSampleRegion(
  width: number,
  height: number,
  appearance: { crop: CanvasCrop; fit?: CanvasImageFit },
  box: { width: number; height: number } | null,
): HistogramRegion {
  const crop = appearance.crop;
  let sx = (width * crop.left) / 100;
  let sy = (height * crop.top) / 100;
  let sw = (width * (100 - crop.left - crop.right)) / 100;
  let sh = (height * (100 - crop.top - crop.bottom)) / 100;

  if (box && (appearance.fit || crop.top || crop.right || crop.bottom || crop.left)) {
    const placement = getCanvasImagePlacement(box, { width, height }, appearance);
    const visibleLeft = Math.max(0, placement.visible.x);
    const visibleTop = Math.max(0, placement.visible.y);
    const visibleRight = Math.min(box.width, placement.visible.x + placement.visible.width);
    const visibleBottom = Math.min(box.height, placement.visible.y + placement.visible.height);
    if (
      visibleRight > visibleLeft &&
      visibleBottom > visibleTop &&
      placement.image.width > 0 &&
      placement.image.height > 0
    ) {
      sx = ((visibleLeft - placement.image.x) / placement.image.width) * width;
      sy = ((visibleTop - placement.image.y) / placement.image.height) * height;
      sw = ((visibleRight - visibleLeft) / placement.image.width) * width;
      sh = ((visibleBottom - visibleTop) / placement.image.height) * height;
    }
  }

  sx = Math.min(width - 1, Math.max(0, sx));
  sy = Math.min(height - 1, Math.max(0, sy));
  sw = Math.min(width - sx, Math.max(1, sw));
  sh = Math.min(height - sy, Math.max(1, sh));
  return { sx, sy, sw, sh };
}

function readHistogramPixels(
  source: CanvasImageSource,
  width: number,
  height: number,
  grade: CanvasGrade,
  bins: HistogramBins,
  region: HistogramRegion,
): HistogramSample {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context || !width || !height) throw new Error("Could not read the media.");
  const scale = Math.min(1, 128 / Math.max(region.sw, region.sh));
  canvas.width = Math.max(1, Math.round(region.sw * scale));
  canvas.height = Math.max(1, Math.round(region.sh * scale));
  context.drawImage(source, region.sx, region.sy, region.sw, region.sh, 0, 0, canvas.width, canvas.height);
  const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
  applyCanvasGrade(imageData.data, grade);
  let pixels = 0;
  let shadow = 0;
  let highlight = 0;
  for (let index = 0; index < imageData.data.length; index += 4) {
    const red = imageData.data[index];
    const green = imageData.data[index + 1];
    const blue = imageData.data[index + 2];
    bins.red[red >> 2]++;
    bins.green[green >> 2]++;
    bins.blue[blue >> 2]++;
    bins.luma[Math.min(63, Math.floor((0.2126 * red + 0.7152 * green + 0.0722 * blue) / 4))]++;
    if (red === 0 || green === 0 || blue === 0) shadow++;
    if (red === 255 || green === 255 || blue === 255) highlight++;
    pixels++;
  }
  return { pixels, shadow, highlight };
}

function Histogram({
  ids,
  grade,
  crop,
  fit,
  loadMedia,
}: {
  ids: string[];
  grade: CanvasGrade;
  crop: CanvasCrop;
  fit: CanvasImageFit;
  loadMedia?: (id: string) => Promise<Blob>;
}) {
  const [state, setState] = useState<HistogramState>({
    bins: null,
    message: ids.length ? HISTOGRAM_LOADING_MESSAGE : "Select an image or video to view its histogram.",
    shadowClip: false,
    highlightClip: false,
  });
  const idsKey = JSON.stringify(ids);
  const gradeKey = JSON.stringify(grade);
  const cropKey = JSON.stringify(crop);
  const loadMediaRef = useRef(loadMedia);
  useEffect(() => {
    loadMediaRef.current = loadMedia;
  });

  useEffect(() => {
    let active = true;
    let busy = false;
    let queued = false;
    let lastSample = 0;
    const sources = JSON.parse(idsKey) as string[];
    const currentGrade = JSON.parse(gradeKey) as CanvasGrade;
    const currentCrop = JSON.parse(cropKey) as CanvasCrop;
    const cache = new Map<string, Promise<HistogramSource>>();
    const watched = new Set<HTMLImageElement | HTMLVideoElement>();

    const release = (source: HistogramSource) => {
      source.image?.close();
      if (source.video) {
        source.video.removeAttribute("src");
        source.video.load();
      }
      if (source.objectUrl) URL.revokeObjectURL(source.objectUrl);
    };

    const loadSource = (id: string) => {
      const existing = cache.get(id);
      if (existing) return existing;
      const pending = (async () => {
        const loader = loadMediaRef.current;
        if (!loader) throw new Error("Could not read the media.");
        const blob = await loader(id);
        const media = findCanvasMedia(id);
        const isVideo = blob.type.startsWith("video/") || media instanceof HTMLVideoElement;
        if (!isVideo) return { image: await createImageBitmap(blob) };
        const objectUrl = URL.createObjectURL(blob);
        const video = document.createElement("video");
        video.muted = true;
        video.playsInline = true;
        video.preload = "auto";
        video.src = objectUrl;
        try {
          await waitForMedia(video, "loadeddata");
          return { video, objectUrl };
        } catch (error) {
          video.removeAttribute("src");
          video.load();
          URL.revokeObjectURL(objectUrl);
          throw error;
        }
      })();
      cache.set(id, pending);
      pending.catch(() => {
        if (cache.get(id) === pending) cache.delete(id);
      });
      return pending;
    };

    const sampleRegion = (id: string, width: number, height: number) => {
      const appearance = readHistogramAppearance(id, { crop: currentCrop, fit });
      return getHistogramSampleRegion(width, height, appearance, appearance.box);
    };

    const sampleSource = async (id: string, bins: HistogramBins): Promise<HistogramSample | -1> => {
      const media = findCanvasMedia(id);
      if (media) {
        const isVideo = media instanceof HTMLVideoElement;
        const width = isVideo ? media.videoWidth : media.naturalWidth;
        const height = isVideo ? media.videoHeight : media.naturalHeight;
        const ready = isVideo ? media.readyState >= 2 : media.complete;
        if (ready && width && height) {
          try {
            return readHistogramPixels(
              media,
              width,
              height,
              currentGrade,
              bins,
              sampleRegion(id, width, height),
            );
          } catch {
            // Cross-origin media has to be read from a downloaded copy.
          }
        } else if (!loadMediaRef.current) {
          return ready ? { pixels: 0, shadow: 0, highlight: 0 } : -1;
        }
      }
      const source = await loadSource(id);
      if (source.video) {
        const time = media instanceof HTMLVideoElement ? media.currentTime : 0;
        await seekHistogramVideo(source.video, time);
        return readHistogramPixels(
          source.video,
          source.video.videoWidth,
          source.video.videoHeight,
          currentGrade,
          bins,
          sampleRegion(id, source.video.videoWidth, source.video.videoHeight),
        );
      }
      if (!source.image) throw new Error("Could not read the media.");
      return readHistogramPixels(
        source.image,
        source.image.width,
        source.image.height,
        currentGrade,
        bins,
        sampleRegion(id, source.image.width, source.image.height),
      );
    };

    const update = async (force = false) => {
      const now = performance.now();
      if (!force && now - lastSample < 200) return;
      if (busy) {
        queued = true;
        return;
      }
      busy = true;
      lastSample = now;
      const bins: HistogramBins = {
        red: Array(HISTOGRAM_BIN_COUNT).fill(0),
        green: Array(HISTOGRAM_BIN_COUNT).fill(0),
        blue: Array(HISTOGRAM_BIN_COUNT).fill(0),
        luma: Array(HISTOGRAM_BIN_COUNT).fill(0),
      };
      let pixels = 0;
      let shadow = 0;
      let highlight = 0;
      let pending = 0;
      let unreadable = 0;
      for (const id of sources) {
        watchMedia(id);
        try {
          const sample = await sampleSource(id, bins);
          if (sample === -1) pending++;
          else if (sample.pixels === 0) unreadable++;
          else {
            pixels += sample.pixels;
            shadow += sample.shadow;
            highlight += sample.highlight;
          }
        } catch {
          unreadable++;
        }
      }

      busy = false;
      if (!active) return;
      const message = pixels
        ? unreadable
          ? "Some selected media could not be read; histogram shows accessible media."
          : null
        : unreadable
          ? "Pixel data is unavailable for this media."
          : pending || sources.length
            ? HISTOGRAM_LOADING_MESSAGE
            : "Select an image or video to view its histogram.";
      const shadowClip = pixels > 0 && shadow / pixels >= HISTOGRAM_CLIP_RATIO;
      const highlightClip = pixels > 0 && highlight / pixels >= HISTOGRAM_CLIP_RATIO;
      setState((previous) => {
        if (
          previous.message === message &&
          previous.shadowClip === shadowClip &&
          previous.highlightClip === highlightClip &&
          previous.bins &&
          bins.red.every((value, index) => value === previous.bins!.red[index]) &&
          bins.green.every((value, index) => value === previous.bins!.green[index]) &&
          bins.blue.every((value, index) => value === previous.bins!.blue[index]) &&
          bins.luma.every((value, index) => value === previous.bins!.luma[index])
        ) {
          return previous;
        }
        return { bins: pixels ? bins : null, message, shadowClip, highlightClip };
      });
      if (queued) {
        queued = false;
        void update(true);
      }
    };

    const onMediaChange = () => {
      void update();
    };
    const watchMedia = (id: string) => {
      const media = findCanvasMedia(id);
      if (!media || watched.has(media)) return;
      watched.add(media);
      media.addEventListener("load", onMediaChange);
      media.addEventListener("loadeddata", onMediaChange);
      media.addEventListener("timeupdate", onMediaChange);
      media.addEventListener("seeked", onMediaChange);
    };

    void update(true);
    return () => {
      active = false;
      for (const media of watched) {
        media.removeEventListener("load", onMediaChange);
        media.removeEventListener("loadeddata", onMediaChange);
        media.removeEventListener("timeupdate", onMediaChange);
        media.removeEventListener("seeked", onMediaChange);
      }
      for (const pending of cache.values()) {
        void pending.then(release).catch(() => {});
      }
    };
  }, [cropKey, fit, gradeKey, idsKey]);

  const bins = state.bins;
  const max = bins
    ? Math.max(1, ...Object.values(bins).flat())
    : 1;
  const areaPath = (values: number[]) =>
    `M0 100 ${values.map((value, index) => `L${(index / (values.length - 1)) * 100} ${100 - (value / max) * 92}`).join(" ")} L100 100 Z`;
  const linePath = (values: number[]) =>
    values.map((value, index) => `${index ? "L" : "M"}${(index / (values.length - 1)) * 100} ${100 - (value / max) * 92}`).join(" ");

  return (
    <div className="flex w-full flex-col gap-1">
      <div className="relative h-16 max-h-16 w-full shrink-0 overflow-hidden rounded-md bg-black/25">
        <svg
          role="img"
          aria-label="Live RGB and luminance histogram for the selected media"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="block h-full max-h-16 w-full"
        >
          {[25, 50, 75].map((at) => (
            <path key={at} d={`M${at} 0V100M0 ${at}H100`} stroke="rgba(255,255,255,0.07)" vectorEffect="non-scaling-stroke" />
          ))}
          {bins && (
            <>
              <path d={areaPath(bins.red)} fill="#f87171" fillOpacity=".22" />
              <path d={areaPath(bins.green)} fill="#4ade80" fillOpacity=".2" />
              <path d={areaPath(bins.blue)} fill="#60a5fa" fillOpacity=".22" />
              <path d={linePath(bins.red)} fill="none" stroke="#f87171" strokeWidth="1" vectorEffect="non-scaling-stroke" />
              <path d={linePath(bins.green)} fill="none" stroke="#4ade80" strokeWidth="1" vectorEffect="non-scaling-stroke" />
              <path d={linePath(bins.blue)} fill="none" stroke="#60a5fa" strokeWidth="1" vectorEffect="non-scaling-stroke" />
              <path d={linePath(bins.luma)} fill="none" stroke="#f4f4f5" strokeOpacity=".8" strokeWidth="1" vectorEffect="non-scaling-stroke" />
            </>
          )}
        </svg>
        {bins && state.shadowClip && (
          <span
            title="Shadows are clipping"
            aria-label="Shadows are clipping"
            className="pointer-events-none absolute left-0 top-0 h-0 w-0 border-r-[7px] border-t-[7px] border-r-transparent border-t-sky-400"
          />
        )}
        {bins && state.highlightClip && (
          <span
            title="Highlights are clipping"
            aria-label="Highlights are clipping"
            className="pointer-events-none absolute right-0 top-0 h-0 w-0 border-l-[7px] border-t-[7px] border-l-transparent border-t-red-400"
          />
        )}
        {state.message && (
          <p role="status" className="pointer-events-none absolute inset-x-1 bottom-1 text-[9px] font-normal text-white/55">
            {state.message === HISTOGRAM_LOADING_MESSAGE ? (
              <svg role="img" aria-label={state.message} className="size-4 animate-spin" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" height="24px" width="24px" fill="#999"><path d="M8.13,21.21Q6.3,20.43 4.94,19.06Q3.58,17.7 2.79,15.88T2,11.99T2.79,8.11T4.94,4.94T8.13,2.79T12,2q0.43,0 0.71,0.29T13,3q0,0.42-0.29,0.71T12,4Q8.68,4 6.34,6.34T4,12t2.34,5.66T12,20t5.66-2.34T20,12q0-0.43 0.29-0.71T21,11q0.43,0 0.71,0.29T22,12q0,2.05-0.79,3.88t-2.15,3.19t-3.17,2.15T12.01,22T8.13,21.21Z"/></svg>
            ) : (
              state.message
            )}
          </p>
        )}
      </div>
      <div className="flex items-center justify-between text-[9px] text-white/45">
        <div className="flex items-center gap-2" aria-label="Histogram channels">
          <span className="text-red-300">R</span>
          <span className="text-green-300">G</span>
          <span className="text-blue-300">B</span>
          <span className="text-white/75">Luma</span>
        </div>
        <span>Shadows <span className="px-1">·</span> Midtones <span className="px-1">·</span> Highlights</span>
      </div>
    </div>
  );
}

function ToneCurve({
  grade,
  onChange,
}: {
  grade: CanvasGrade;
  onChange: (grade: CanvasGrade) => void;
}) {
  const [channel, setChannel] = useState<CanvasGradeCurveChannel>("luma");
  const [dragging, setDragging] = useState<number | null>(null);
  const points: CanvasGradeCurvePoint[] = grade.curves?.[channel] ?? [[0, 0], [100, 100]];
  const sorted = [...points].sort((a, b) => a[0] - b[0]);

  const commit = (next: CanvasGradeCurvePoint[]) => {
    onChange({
      curves: {
        ...grade.curves,
        [channel]: next.sort((a, b) => a[0] - b[0]),
      },
    });
  };

  const position = (event: { currentTarget: SVGSVGElement; clientX: number; clientY: number }) => {
    const rect = event.currentTarget.getBoundingClientRect();
    return [
      Math.min(100, Math.max(0, ((event.clientX - rect.left) / rect.width) * 100)),
      Math.min(100, Math.max(0, (1 - (event.clientY - rect.top) / rect.height) * 100)),
    ] as CanvasGradeCurvePoint;
  };

  const movePoint = (index: number, next: CanvasGradeCurvePoint) => {
    const nextPoints = sorted.map((point, pointIndex) => {
      if (pointIndex !== index) return point;
      if (index === 0) return [0, next[1]] as CanvasGradeCurvePoint;
      if (index === sorted.length - 1) return [100, next[1]] as CanvasGradeCurvePoint;
      return [
        Math.min(sorted[pointIndex + 1][0] - 2, Math.max(sorted[pointIndex - 1][0] + 2, next[0])),
        next[1],
      ] as CanvasGradeCurvePoint;
    });
    commit(nextPoints);
  };

  const path = sorted.map((point, index) =>
    `${index ? "L" : "M"}${point[0]} ${100 - point[1]}`,
  ).join(" ");

  return (
    <div className="flex w-full flex-col gap-1.5">
      <div className="flex w-full items-center gap-0.5">
        {CANVAS_CURVE_CHANNELS.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={channel === option}
            onClick={() => {
              setChannel(option);
              setDragging(null);
            }}
            className={`h-6 flex-1 rounded-sm outline-none ${channel === option ? "bg-white/20 text-white" : "text-white/55 hover:bg-white/10 hover:text-white"}`}
          >
            {CURVE_LABELS[option]}
          </button>
        ))}
      </div>
      <svg
        data-grade-curve
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="h-24 w-full touch-none rounded-md bg-black/25"
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          const [x, y] = position(event);
          let nearest = -1;
          let nearestDistance = 12;
          sorted.forEach((point, index) => {
            const distance = Math.hypot(point[0] - x, point[1] - y);
            if (distance < nearestDistance) {
              nearest = index;
              nearestDistance = distance;
            }
          });
          if (nearest >= 0) {
            event.preventDefault();
            event.currentTarget.setPointerCapture(event.pointerId);
            setDragging(nearest);
            movePoint(nearest, [x, y]);
          }
        }}
        onPointerMove={(event) => {
          if (dragging === null || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
          movePoint(dragging, position(event));
        }}
        onPointerUp={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
          setDragging(null);
        }}
        onPointerCancel={() => setDragging(null)}
        onDoubleClick={(event) => {
          const [x, y] = position(event);
          if (x < 3 || x > 97) return;
          const nearest = sorted.findIndex((point) => Math.abs(point[0] - x) < 5);
          if (nearest >= 0) return;
          commit([...sorted, [Math.round(x), Math.round(y)]]);
        }}
      >
        {[25, 50, 75].map((at) => (
          <path key={at} d={`M${at} 0V100M0 ${at}H100`} stroke="rgba(255,255,255,0.06)" vectorEffect="non-scaling-stroke" />
        ))}
        <path d="M0 100L100 0" stroke="rgba(255,255,255,0.15)" strokeDasharray="2 3" vectorEffect="non-scaling-stroke" />
        <path d={path} fill="none" stroke={CURVE_COLORS[channel]} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
        {sorted.map((point, index) => (
          <circle
            key={`${index}-${point[0]}-${point[1]}`}
            cx={point[0]}
            cy={100 - point[1]}
            r={dragging === index ? 2.8 : 2}
            fill="#262626"
            stroke={CURVE_COLORS[channel]}
            strokeWidth={1}
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </svg>
      <div className="flex h-6 items-center justify-between text-white/45">
        <span>Drag points. Double-click to add.</span>
        <ResetButton
          label={`Reset ${CURVE_LABELS[channel]} curve`}
          disabled={!grade.curves?.[channel]}
          onClick={() => {
            const curves = { ...grade.curves };
            delete curves[channel];
            onChange({ curves });
          }}
        />
      </div>
    </div>
  );
}

export default function ColorGradingSection({
  media,
  loadMedia,
  onUpdate,
}: {
  media: NonNullable<AppearanceSettings["media"]>;
  loadMedia?: (id: string) => Promise<Blob>;
  onUpdate: (update: CanvasAppearanceUpdate) => void;
}) {
  const [tab, setTab] = useState<Tab>("Wheels");
  const { grade } = media;
  const graded = Object.keys(grade).length > 0;
  const preset = PRESETS.find((option) =>
    CANVAS_GRADE_FIELDS.every((field) => (option.grade[field] ?? 0) === (grade[field] ?? 0)) &&
    CANVAS_CURVE_CHANNELS.every((channel) => !grade.curves?.[channel] && !option.grade.curves?.[channel]),
  );
  const update = (next: CanvasGrade) => onUpdate({ grade: next });
  const isEdited = (name: Tab) =>
    name === "Wheels"
      ? WHEELS.some(({ wheel }) => grade[wheel] || grade[`${wheel}X`] || grade[`${wheel}Y`])
      : TAB_FIELDS[name].some((field) => grade[field]) ||
        (name === "Tone" && CANVAS_CURVE_CHANNELS.some((channel) => grade.curves?.[channel])) ||
        (name === "Color" && CANVAS_HSL_FIELDS.some((field) => grade[field]));
  useEffect(() => () => setCanvasGradeCompare([]), []);
  const stopCompare = () => setCanvasGradeCompare([]);

  return (
    <StyleSection title="Basic color grading">
      <StyleField label="Look">
        <div className="flex w-full max-w-44 items-center gap-1">
          <div className="min-w-0 flex-1">
            <SelectField
              label="Color grading look"
              value={preset?.value ?? "custom"}
              options={preset ? PRESETS : [{ value: "custom", label: "Custom" }, ...PRESETS]}
              onChange={(value) => {
                const next = PRESETS.find((option) => option.value === value);
                if (next) onUpdate({ replaceGrade: next.grade });
              }}
            />
          </div>
          <button
            type="button"
            aria-label="Hold to compare with the original"
            title="Hold to compare with the original"
            disabled={!graded}
            onPointerDown={(event) => {
              if (event.button !== 0) return;
              event.currentTarget.setPointerCapture(event.pointerId);
              setCanvasGradeCompare(media.ids);
            }}
            onPointerUp={stopCompare}
            onPointerCancel={stopCompare}
            onLostPointerCapture={stopCompare}
            onKeyDown={(event) => {
              if (event.key === " " || event.key === "Enter") {
                event.preventDefault();
                setCanvasGradeCompare(media.ids);
              }
            }}
            onKeyUp={stopCompare}
            onBlur={stopCompare}
            className="flex h-6 w-6 flex-none touch-none items-center justify-center rounded bg-white/10 text-white outline-none transition-colors hover:bg-white/20 focus-visible:bg-white/20 active:bg-white/30 disabled:opacity-40 disabled:hover:bg-white/10"
          >
            <Eye aria-hidden="true" size={11} />
          </button>
          <ResetButton label="Reset color grading" disabled={!graded} onClick={() => onUpdate({ grade: null })} />
        </div>
      </StyleField>

      <Histogram ids={media.ids} grade={grade} crop={media.crop} fit={media.fit} loadMedia={loadMedia} />

      <StyleField label="Adjust">
        <div role="tablist" aria-label="Color grading controls" className="flex w-full max-w-44 rounded bg-white/10 p-0.5">
          {TABS.map((name) => (
            <button
              key={name}
              type="button"
              role="tab"
              aria-selected={tab === name}
              onClick={() => setTab(name)}
              className={`flex h-6 flex-1 items-center justify-center gap-1 rounded-sm outline-none transition-colors focus-visible:bg-white/20 ${
                tab === name ? "bg-white/20 text-white" : "text-white/55 hover:text-white"
              }`}
            >
              {name}
              {isEdited(name) && <span aria-hidden="true" className="h-1 w-1 rounded-full bg-sky-400" />}
            </button>
          ))}
        </div>
      </StyleField>

      <div role="tabpanel" aria-label={tab} className="flex w-full flex-col gap-2 pt-1">
        {tab === "Wheels" ? (
          <div className="grid w-full grid-cols-3 gap-2">
            {WHEELS.map((item) => (
              <ColorWheel key={item.wheel} {...item} grade={grade} onChange={update} />
            ))}
          </div>
        ) : (
          <>
            {tab === "Tone" && (
              <ToneCurve grade={grade} onChange={update} />
            )}
            {TAB_FIELDS[tab].map((field) => {
              const range = getCanvasGradeRange(field);
              return (
                <GradeSlider
                  key={field}
                  label={field[0].toUpperCase() + field.slice(1)}
                  value={grade[field] ?? 0}
                  min={field === "fade" || field === "grain" ? 0 : -range}
                  max={range}
                  track={TRACKS[field]}
                  onChange={(next) => update({ [field]: next })}
                />
              );
            })}
            {tab === "Color" && <HslMixer grade={grade} onChange={update} />}
          </>
        )}
      </div>
    </StyleSection>
  );
}
