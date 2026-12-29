"use client";

import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from "react";
import { TiVolumeDown, TiVolumeMute } from "react-icons/ti";

import { ChevronDown, Percent, RotateCcw } from "lucide-react";
import {
  CANVAS_VIDEO_SPEEDS,
  getCanvasAudioRange,
  getCanvasVideoRange,
  MIN_CANVAS_VIDEO_CLIP,
  type CanvasAppearanceUpdate,
  type CanvasVideoClip,
} from "@/lib/canvas-appearance";
import { buttonClass, flyoutMenuClass, flyoutMenuItemClass } from "./canvas-ui";
import {
  getCanvasVideoDuration,
  seekCanvasVideo,
  setCanvasVideoMuted,
  setCanvasVideoScrubbing,
  setCanvasVideoTrimPreview,
  waitForCanvasVideoScrub,
} from "./canvas-video-playback";
import { IoPauseSharp, IoPlaySharp } from "react-icons/io5";

const THUMBNAILS = 12;
type Range = { start: number; end: number };
type DragMode = "seek" | "start" | "end";
type Track = "video" | "audio";
const WAVEFORM_BARS = 160;
const waveforms = new Map<string, Promise<number[] | null>>();

async function readWaveform(blob: Blob) {
  const context = new OfflineAudioContext(1, 1, 22050);
  const audio = await context.decodeAudioData(await blob.arrayBuffer());
  const channels = Array.from({ length: audio.numberOfChannels }, (_, index) =>
    audio.getChannelData(index),
  );
  const size = Math.max(1, Math.floor(audio.length / WAVEFORM_BARS));
  const step = Math.max(1, Math.floor(size / 200));
  const peaks = Array.from({ length: WAVEFORM_BARS }, (_, bar) => {
    let peak = 0;
    const from = bar * size;
    const to = Math.min(audio.length, from + size);
    for (const channel of channels) {
      for (let i = from; i < to; i += step)
        peak = Math.max(peak, Math.abs(channel[i]));
    }
    return peak;
  });
  const loudest = Math.max(...peaks);
  return peaks.map((peak) => (loudest > 0 ? peak / loudest : 0));
}

function Waveform({
  id,
  loadSource,
  volume,
}: {
  id: string;
  loadSource: () => Promise<Blob>;
  volume: number;
}) {
  const [peaks, setPeaks] = useState<number[] | null | undefined>(undefined);
  const loadRef = useRef(loadSource);
  useEffect(() => {
    loadRef.current = loadSource;
  });
  useEffect(() => {
    let cancelled = false;
    let pending = waveforms.get(id);
    if (!pending) {
      pending = waitForCanvasVideoScrub()
        .then(() => loadRef.current())
        .then(readWaveform)
        .catch(() => null);
      waveforms.set(id, pending);
      if (waveforms.size > 20) waveforms.delete(waveforms.keys().next().value!);
    }
    pending.then((result) => {
      if (!cancelled) setPeaks(result);
    });
    return () => {
      cancelled = true;
    };
  }, [id]);

  const level = 0.25 + (volume / 100) * 0.75;
  return (
    <div
      aria-hidden="true"
      data-audio-waveform={
        peaks ? "ready" : peaks === null ? "empty" : "loading"
      }
      className="pointer-events-none absolute inset-0 flex items-center overflow-hidden rounded-md bg-emerald-950/80"
    >
      {peaks ? (
        <svg
          viewBox={`0 0 ${peaks.length} 100`}
          preserveAspectRatio="none"
          className="h-full w-full fill-emerald-400/80"
        >
          {peaks.map((peak, index) => {
            const height = Math.max(4, peak * 84 * level);
            return (
              <rect
                key={index}
                x={index + 0.15}
                y={50 - height / 2}
                width={0.7}
                height={height}
              />
            );
          })}
        </svg>
      ) : (
        <span className="h-px w-full bg-emerald-400/50" />
      )}
    </div>
  );
}
const openTimelines = new WeakSet<HTMLVideoElement>();

function formatTime(seconds: number) {
  const tenths = Math.max(0, Math.round(seconds * 10));
  const minutes = Math.floor(tenths / 600);
  const rest = (tenths % 600) / 10;
  return `${minutes}:${rest.toFixed(1).padStart(4, "0")}`;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function round(value: number) {
  return Math.round(value * 100) / 100;
}

function waitFor(video: HTMLVideoElement, event: string) {
  return new Promise<void>((resolve, reject) => {
    const done = () => {
      video.removeEventListener(event, done);
      video.removeEventListener("error", fail);
      resolve();
    };
    const fail = () => {
      video.removeEventListener(event, done);
      video.removeEventListener("error", fail);
      reject(new Error("Could not read the video."));
    };
    video.addEventListener(event, done);
    video.addEventListener("error", fail);
  });
}

function Filmstrip({ src, duration }: { src: string; duration: number }) {
  const stripRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const strip = stripRef.current;
    if (!strip || !duration) return;
    let cancelled = false;
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    const draw = async () => {
      const loaded = waitFor(video, "loadeddata");
      video.src = src;
      await loaded;
      const canvases = Array.from(strip.querySelectorAll("canvas"));
      for (const [index, canvas] of canvases.entries()) {
        if (cancelled) return;
        await waitForCanvasVideoScrub();
        if (cancelled) return;
        const seeked = waitFor(video, "seeked");
        video.currentTime = ((index + 0.5) / canvases.length) * duration;
        await seeked;
        if (cancelled) return;
        const context = canvas.getContext("2d");
        if (!context) continue;
        const scale = Math.max(
          canvas.width / video.videoWidth,
          canvas.height / video.videoHeight,
        );
        const width = video.videoWidth * scale;
        const height = video.videoHeight * scale;
        context.drawImage(
          video,
          (canvas.width - width) / 2,
          (canvas.height - height) / 2,
          width,
          height,
        );
        canvas.dataset.ready = "true";
      }
    };
    draw().catch(() => {});
    return () => {
      cancelled = true;
      video.removeAttribute("src");
      video.load();
    };
  }, [src, duration]);

  return (
    <div
      ref={stripRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 flex overflow-hidden rounded-md bg-black/40"
    >
      {Array.from({ length: THUMBNAILS }, (_, index) => (
        <canvas
          key={index}
          data-video-thumbnail
          width={96}
          height={80}
          className="h-full min-w-0 flex-1 object-cover"
        />
      ))}
    </div>
  );
}

export default function CanvasVideoTimeline({
  id,
  name,
  src,
  clip,
  worldRef,
  canvasRef,
  rulersVisible,
  sidebarOpen,
  autoplay,
  disabled,
  loadSource,
  onUpdate,
  onError,
}: {
  id: string;
  name: string;
  src: string;
  clip: CanvasVideoClip | undefined;
  worldRef: RefObject<HTMLDivElement | null>;
  canvasRef: RefObject<HTMLDivElement | null>;
  rulersVisible: boolean;
  sidebarOpen: boolean;
  autoplay: boolean;
  disabled: boolean;
  loadSource: () => Promise<Blob>;
  onUpdate: (update: CanvasAppearanceUpdate) => void;
  onError: (message: string) => void;
}) {
  const [video, setVideo] = useState<HTMLVideoElement | null>(null);
  const [duration, setDuration] = useState(0);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const [draft, setDraft] = useState<Range | null>(null);
  const [audioDraft, setAudioDraft] = useState<Range | null>(null);
  const [speedOpen, setSpeedOpen] = useState(false);
  const [volumeOpen, setVolumeOpen] = useState(false);
  const trackRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    mode: DragMode;
    track: Track;
    wasPlaying: boolean;
    range: Range;
    pointerId: number;
  } | null>(null);
  const autoplayRef = useRef(autoplay);
  useEffect(() => {
    autoplayRef.current = autoplay;
  }, [autoplay]);

  useEffect(() => {
    const element = worldRef.current?.querySelector<HTMLVideoElement>(
      `[data-canvas-image-id="${CSS.escape(id)}"] video`,
    );
    if (!element) return;
    let frame = 0;
    const sync = () => {
      setDuration(getCanvasVideoDuration(element));
      setPlaying(!element.paused);
      setMuted(element.muted);
      if (!dragRef.current) setTime(element.currentTime);
    };
    const tick = () => {
      if (!dragRef.current) setTime(element.currentTime);
      frame = element.paused ? 0 : requestAnimationFrame(tick);
    };
    const onPlay = () => {
      sync();
      if (!frame) frame = requestAnimationFrame(tick);
    };
    const events = [
      "loadedmetadata",
      "durationchange",
      "pause",
      "volumechange",
      "timeupdate",
      "seeked",
    ];
    for (const event of events) element.addEventListener(event, sync);
    element.addEventListener("play", onPlay);
    openTimelines.add(element);
    const initial = setTimeout(() => {
      setVideo(element);
      element.preload = "auto";
      const wasPlaying = !element.paused;
      element.muted = false;
      if (wasPlaying) {
        setTimeout(() => {
          if (!openTimelines.has(element) || !element.paused || dragRef.current)
            return;
          element.muted = true;
          element.play().catch(() => {});
        }, 100);
      }
      onPlay();
    });
    return () => {
      clearTimeout(initial);
      cancelAnimationFrame(frame);
      for (const event of events) element.removeEventListener(event, sync);
      element.removeEventListener("play", onPlay);
      setCanvasVideoTrimPreview(element, false);
      setCanvasVideoScrubbing(false);
      element.preload = "metadata";
      openTimelines.delete(element);
      const keepPlaying = autoplayRef.current;
      queueMicrotask(() => {
        if (openTimelines.has(element)) return;
        element.muted = true;
        if (!keepPlaying) element.pause();
      });
    };
  }, [id, src, worldRef]);

  useEffect(() => {
    if (!speedOpen) return;
    const closeOutside = (event: PointerEvent) => {
      if (
        !(event.target instanceof Element) ||
        !event.target.closest("[data-video-speed]")
      )
        setSpeedOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      setSpeedOpen(false);
    };
    window.addEventListener("pointerdown", closeOutside, true);
    window.addEventListener("keydown", closeOnEscape, true);
    return () => {
      window.removeEventListener("pointerdown", closeOutside, true);
      window.removeEventListener("keydown", closeOnEscape, true);
    };
  }, [speedOpen]);

  useEffect(() => {
    if (!volumeOpen) return;
    const closeOutside = (event: PointerEvent) => {
      if (
        !(event.target instanceof Element) ||
        !event.target.closest("[data-video-volume]")
      )
        setVolumeOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      setVolumeOpen(false);
      canvasRef.current?.focus({ preventScroll: true });
    };
    window.addEventListener("pointerdown", closeOutside, true);
    window.addEventListener("keydown", closeOnEscape, true);
    return () => {
      window.removeEventListener("pointerdown", closeOutside, true);
      window.removeEventListener("keydown", closeOnEscape, true);
    };
  }, [volumeOpen, canvasRef]);

  const saved = getCanvasVideoRange(clip, duration);
  const range = draft ?? saved;
  const savedAudio = getCanvasAudioRange(clip, duration);
  const audioRange = audioDraft ?? savedAudio;
  const volume = clip?.volume ?? 100;
  const speed = clip?.speed ?? 1;
  const minimum = Math.min(MIN_CANVAS_VIDEO_CLIP, duration);
  const ready = video !== null && duration > 0;
  const editable = ready && !disabled;
  const trimmed = clip?.start !== undefined || clip?.end !== undefined;
  const percent = (value: number) =>
    `${duration ? (clamp(value, 0, duration) / duration) * 100 : 0}%`;

  const play = () => {
    video?.play().catch((error: unknown) => {
      if (error instanceof DOMException && error.name === "AbortError") return;
      if (
        error instanceof DOMException &&
        error.name === "NotAllowedError" &&
        !video.muted
      ) {
        setCanvasVideoMuted(video, true);
        play();
        return;
      }
      onError("Could not play this video.");
    });
  };
  const seek = (value: number, preview = false) => {
    if (!video) return;
    seekCanvasVideo(video, value, preview);
    setTime(value);
  };
  const focusCanvas = () => canvasRef.current?.focus({ preventScroll: true });

  const commit = (next: Range, track: Track = "video") => {
    const start = round(next.start);
    const end = next.end >= duration - 0.01 ? null : round(next.end);
    onUpdate({
      video:
        track === "audio"
          ? { audioStart: start, audioEnd: end }
          : { start, end },
    });
  };
  const savedFor = (track: Track) => (track === "audio" ? savedAudio : saved);
  const setDraftFor = (track: Track, next: Range | null) =>
    track === "audio" ? setAudioDraft(next) : setDraft(next);

  const adjust = (mode: "start" | "end", value: number, from: Range): Range =>
    mode === "start"
      ? { start: clamp(value, 0, from.end - minimum), end: from.end }
      : {
          start: from.start,
          end: clamp(value, from.start + minimum, duration),
        };

  const timeAt = (clientX: number) => {
    const rect = trackRef.current!.getBoundingClientRect();
    return clamp((clientX - rect.left) / rect.width, 0, 1) * duration;
  };

  const begin = (
    mode: DragMode,
    event: ReactPointerEvent<HTMLElement>,
    track: Track = "video",
  ) => {
    if (!video || !ready || event.button !== 0) return;
    if (mode !== "seek" && !editable) return;
    event.preventDefault();
    event.stopPropagation();
    focusCanvas();
    trackRef.current!.setPointerCapture(event.pointerId);
    const current = savedFor(track);
    dragRef.current = {
      mode,
      track,
      wasPlaying: !video.paused,
      range: current,
      pointerId: event.pointerId,
    };
    video.pause();
    setCanvasVideoScrubbing(true);
    if (mode === "seek") {
      seek(clamp(timeAt(event.clientX), saved.start, saved.end), true);
    } else {
      setCanvasVideoTrimPreview(video, true);
      setDraftFor(track, current);
      seek(
        track === "audio"
          ? clamp(current[mode], saved.start, saved.end)
          : current[mode],
        true,
      );
    }
  };

  const move = (event: ReactPointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const value = timeAt(event.clientX);
    if (drag.mode === "seek") {
      seek(clamp(value, drag.range.start, drag.range.end), true);
      return;
    }
    drag.range = adjust(drag.mode, value, drag.range);
    setDraftFor(drag.track, drag.range);
    const at = drag.range[drag.mode];
    seek(drag.track === "audio" ? clamp(at, saved.start, saved.end) : at, true);
  };

  const finish = (event: ReactPointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId || !video) return;
    dragRef.current = null;
    setCanvasVideoScrubbing(false);
    if (drag.mode === "seek") {
      seek(clamp(time, saved.start, saved.end));
      if (drag.wasPlaying) play();
      return;
    }
    const before = savedFor(drag.track);
    setDraftFor(drag.track, null);
    if (drag.range.start !== before.start || drag.range.end !== before.end)
      commit(drag.range, drag.track);
    if (drag.wasPlaying)
      seek(
        clamp(
          drag.range.start,
          drag.track === "audio" ? saved.start : 0,
          drag.track === "audio" ? saved.end : duration,
        ),
      );
    // Let the saved range reach the player before it resumes enforcing the trim.
    setTimeout(() => {
      if (dragRef.current) return;
      setCanvasVideoTrimPreview(video, false);
      if (drag.wasPlaying && openTimelines.has(video)) play();
    });
  };

  const nudge = (
    mode: DragMode,
    event: ReactKeyboardEvent<HTMLElement>,
    track: Track,
  ) => {
    if (!ready || event.metaKey || event.ctrlKey || event.altKey) return;
    const step = event.shiftKey ? 1 : 0.1;
    const delta = {
      ArrowLeft: -step,
      ArrowDown: -step,
      ArrowRight: step,
      ArrowUp: step,
    }[event.key];
    const edge =
      event.key === "Home" ? -Infinity : event.key === "End" ? Infinity : null;
    if (delta === undefined && edge === null) return;
    event.preventDefault();
    event.stopPropagation();
    if (mode === "seek") {
      seek(clamp(edge ?? time + delta!, saved.start, saved.end));
      return;
    }
    if (!editable) return;
    const current = savedFor(track);
    const next = adjust(mode, edge ?? current[mode] + delta!, current);
    commit(next, track);
    setTimeout(() => {
      if (video?.paused && openTimelines.has(video))
        seek(
          track === "audio"
            ? clamp(next[mode], saved.start, saved.end)
            : next[mode],
        );
    });
  };

  const sliderProps = (
    mode: DragMode,
    label: string,
    value: number,
    min: number,
    max: number,
    track: Track = "video",
  ) => ({
    role: "slider",
    tabIndex: mode === "seek" || editable ? 0 : -1,
    "aria-label": label,
    "aria-orientation": "horizontal" as const,
    "aria-valuemin": round(min),
    "aria-valuemax": round(max),
    "aria-valuenow": round(value),
    "aria-valuetext": formatTime(value),
    "aria-disabled": mode !== "seek" && !editable ? true : undefined,
    onKeyDown: (event: ReactKeyboardEvent<HTMLElement>) =>
      nudge(mode, event, track),
  });

  const control = `${buttonClass} disabled:cursor-not-allowed disabled:opacity-40`;
  const playhead = clamp(time, range.start, range.end);

  return (
    <div
      data-canvas-video-timeline
      role="group"
      aria-label={`Video timeline for ${name}`}
      className={`absolute ${rulersVisible ? "bottom-16" : "bottom-14"} flex -translate-x-1/2 flex-col gap-1.5 rounded-xl border-2 border-black/5 bg-[#333333] p-2 text-white transition-[bottom,left] duration-300 ease-out`}
      style={{
        left: sidebarOpen
          ? "max(50%, calc(21rem + min(20rem, (100% - 22rem) / 2)))"
          : "50%",
        width: sidebarOpen
          ? "min(30rem, calc(100% - 20rem))"
          : "min(40rem, calc(100% - 2rem))",
      }}
      onClick={(event) => {
        if (
          event.detail > 0 &&
          !(
            event.target instanceof Element &&
            event.target.closest("[data-video-volume-menu]")
          )
        )
          focusCanvas();
      }}
      onKeyDown={(event) => {
        if (event.defaultPrevented) return;
        if (event.key === "Escape") {
          focusCanvas();
          return;
        }
        if (
          (event.metaKey || event.ctrlKey) &&
          ["z", "y"].includes(event.key.toLowerCase())
        ) {
          event.preventDefault();
          canvasRef.current?.dispatchEvent(
            new KeyboardEvent("keydown", {
              key: event.key,
              code: event.code,
              metaKey: event.metaKey,
              ctrlKey: event.ctrlKey,
              shiftKey: event.shiftKey,
              bubbles: true,
              cancelable: true,
            }),
          );
        }
      }}
    >
      <div className="hidden">
        <button
          type="button"
          aria-label={playing ? "Pause video" : "Play video"}
          title={playing ? "Pause" : "Play"}
          disabled={!ready}
          className={control}
          onClick={() => (playing ? video?.pause() : play())}
        >
          {playing ? (
            <IoPauseSharp size={14} fill="currentColor" />
          ) : (
            <IoPlaySharp size={14} fill="currentColor" />
          )}
        </button>
        <button
          type="button"
          aria-label={muted ? "Unmute video" : "Mute video"}
          title={muted ? "Unmute" : "Mute"}
          disabled={!ready}
          className={control}
          onClick={() => {
            if (video) setCanvasVideoMuted(video, !video.muted);
          }}
        >
          {muted ? <TiVolumeMute size={18} /> : <TiVolumeDown size={18} />}
        </button>
        <span
          data-video-time
          className="ml-1 text-[11px] font-semibold tabular-nums"
        >
          {formatTime(playhead - range.start)}
          <span className="text-white/50">
            {" "}
            : {formatTime(range.end - range.start)}
          </span>
        </span>
        <span className="ml-2 min-w-0 flex-1 font-semibold truncate text-[11px] text-white/50">
          {name}
        </span>
        {trimmed && (
          <button
            type="button"
            aria-label="Reset trim"
            title="Reset trim"
            disabled={!editable}
            className={control}
            onClick={() => onUpdate({ video: { start: 0, end: null } })}
          >
            <RotateCcw size={13} />
          </button>
        )}
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-1.5 gap-y-1.5">
        <div className="min-w-0 flex-1 px-2">
          <div
            ref={trackRef}
            data-video-track
            className="relative h-10 cursor-pointer touch-none select-none"
            onPointerDown={(event) => begin("seek", event)}
            onPointerMove={move}
            onPointerUp={finish}
            onPointerCancel={finish}
            onLostPointerCapture={finish}
          >
            {ready ? (
              <Filmstrip src={src} duration={duration} />
            ) : (
              <div className="absolute inset-0 rounded-md bg-black/40" />
            )}
            {ready && (
              <>
                <div
                  className="pointer-events-none absolute inset-y-0 left-0 rounded-l-md bg-black/65"
                  style={{ width: percent(range.start) }}
                />
                <div
                  className="pointer-events-none absolute inset-y-0 right-0 rounded-r-md bg-black/65"
                  style={{ left: percent(range.end) }}
                />
                <div
                  className="pointer-events-none absolute inset-y-0 border-y-2 border-sky-500"
                  style={{
                    left: percent(range.start),
                    right: `calc(100% - ${percent(range.end)})`,
                  }}
                />
                {(["start", "end"] as const).map((mode) => (
                  <div
                    key={mode}
                    data-video-trim={mode}
                    {...sliderProps(
                      mode,
                      mode === "start" ? "Trim start" : "Trim end",
                      range[mode],
                      mode === "start" ? 0 : range.start + minimum,
                      mode === "start" ? range.end - minimum : duration,
                    )}
                    title={`${mode === "start" ? "Start" : "End"} ${formatTime(range[mode])}`}
                    className={`absolute inset-y-0 z-10 flex w-2 items-center justify-center bg-sky-500 outline-none focus-visible:ring-2 focus-visible:ring-white ${
                      mode === "start"
                        ? "-translate-x-full rounded-l-sm"
                        : "rounded-r-sm"
                    } ${editable ? "cursor-ew-resize" : "cursor-not-allowed opacity-50"}`}
                    style={{ left: percent(range[mode]) }}
                    onPointerDown={(event) => {
                      event.stopPropagation();
                      begin(mode, event);
                    }}
                  >
                    <span className="h-5 w-[2px] bg-white/80" />
                  </div>
                ))}
                <div
                  data-video-playhead
                  {...sliderProps(
                    "seek",
                    "Playhead",
                    playhead,
                    range.start,
                    range.end,
                  )}
                  className="group pointer-events-none absolute -inset-y-0.5 z-20 flex w-3 -translate-x-1/2 justify-center outline-none"
                  style={{ left: percent(playhead) }}
                >
                  <span className="h-full w-0.5 rounded-full bg-white shadow-[0_0_2px_rgba(0,0,0,0.8)] group-focus-visible:bg-sky-300" />
                  <span
                    className="pointer-events-auto absolute -top-1 h-2.5 w-2.5 cursor-ew-resize rounded-full bg-white shadow group-focus-visible:bg-sky-300"
                    onPointerDown={(event) => begin("seek", event)}
                  />
                </div>
              </>
            )}
          </div>
        </div>
        <div data-video-speed className="relative shrink-0">
          <button
            type="button"
            aria-label={`Playback speed ${speed}x`}
            title="Playback speed"
            aria-haspopup="menu"
            aria-expanded={speedOpen}
            disabled={!editable}
            className={`flex h-10 w-full min-w-16 hidden cursor-pointer items-center justify-center gap-1 rounded-lg px-2 text-xs font-semibold tabular-nums hover:bg-[#555] disabled:cursor-not-allowed disabled:opacity-40 ${speedOpen ? "bg-white/20" : ""}`}
            onClick={() => setSpeedOpen((open) => !open)}
          >
            {speed}x
            <ChevronDown size={12} className="text-white/60" />
          </button>
          {speedOpen && (
            <div
              role="menu"
              aria-label="Playback speed"
              className={`${flyoutMenuClass.replace("min-w-36", "min-w-20")} right-0`}
            >
              {CANVAS_VIDEO_SPEEDS.map((option) => (
                <button
                  key={option}
                  type="button"
                  role="menuitemradio"
                  aria-checked={option === speed}
                  className={`${flyoutMenuItemClass} cursor-pointer tabular-nums ${option === speed ? "bg-white/15" : ""}`}
                  onClick={() => {
                    onUpdate({ video: { speed: option } });
                    setSpeedOpen(false);
                  }}
                >
                  {option}x
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1 px-2">
          <div
            data-audio-track
            className="relative h-8 cursor-pointer touch-none select-none"
            onPointerDown={(event) => begin("seek", event)}
          >
            {ready ? (
              <Waveform id={id} loadSource={loadSource} volume={volume} />
            ) : (
              <div className="absolute inset-0 rounded-md bg-black/40" />
            )}
            {ready && (
              <>
                <div
                  className="pointer-events-none absolute inset-y-0 left-0 rounded-l-md bg-black/65"
                  style={{ width: percent(audioRange.start) }}
                />
                <div
                  className="pointer-events-none absolute inset-y-0 right-0 rounded-r-md bg-black/65"
                  style={{ left: percent(audioRange.end) }}
                />
                <div
                  className="pointer-events-none absolute inset-y-0 border-y-2 border-emerald-500"
                  style={{
                    left: percent(audioRange.start),
                    right: `calc(100% - ${percent(audioRange.end)})`,
                  }}
                />
                {(["start", "end"] as const).map((mode) => (
                  <div
                    key={mode}
                    data-audio-trim={mode}
                    {...sliderProps(
                      mode,
                      mode === "start" ? "Audio trim start" : "Audio trim end",
                      audioRange[mode],
                      mode === "start" ? 0 : audioRange.start + minimum,
                      mode === "start" ? audioRange.end - minimum : duration,
                      "audio",
                    )}
                    title={`Audio ${mode} ${formatTime(audioRange[mode])}`}
                    className={`absolute inset-y-0 z-10 flex w-2 items-center justify-center bg-emerald-500 outline-none focus-visible:ring-2 focus-visible:ring-white ${
                      mode === "start"
                        ? "-translate-x-full rounded-l-sm"
                        : "rounded-r-sm"
                    } ${editable ? "cursor-ew-resize" : "cursor-not-allowed opacity-50"}`}
                    style={{ left: percent(audioRange[mode]) }}
                    onPointerDown={(event) => {
                      event.stopPropagation();
                      begin(mode, event, "audio");
                    }}
                  >
                    <span className="h-4 w-[2px] bg-white/80" />
                  </div>
                ))}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-2 -bottom-0.5 z-20 w-0.5 -translate-x-1/2 rounded-b-full bg-white shadow-[0_0_2px_rgba(0,0,0,0.8)]"
                  style={{ left: percent(playhead) }}
                />
              </>
            )}
          </div>
        </div>
        <div data-video-volume className="relative shrink-0">
          <button
            type="button"
            aria-label={`Volume ${volume}%`}
            title="Volume"
            aria-haspopup="dialog"
            aria-expanded={volumeOpen}
            disabled={!editable}
            className={`flex h-8 hidden w-full min-w-16 cursor-pointer items-center justify-center gap-1 rounded-lg px-2 text-xs font-semibold tabular-nums hover:bg-[#555] disabled:cursor-not-allowed disabled:opacity-40 ${volumeOpen ? "bg-white/20" : ""}`}
            onClick={() => setVolumeOpen((open) => !open)}
          >
            {volume}
            <Percent size={12} />
          </button>
          {volumeOpen && (
            <div
              role="dialog"
              aria-label="Volume"
              data-video-volume-menu
              className={`${flyoutMenuClass.replace("mb-2", "mb-16")} right-0 w-44 text-[11px] font-semibold`}
              onKeyDown={(event) => {
                if (event.key !== "Enter") return;
                setVolumeOpen(false);
                focusCanvas();
              }}
            >
              <div className="flex items-center gap-2 p-1.5">
                <input
                  type="range"
                  aria-label="Volume slider"
                  min={0}
                  max={100}
                  step={1}
                  value={volume}
                  onChange={(event) =>
                    onUpdate({ video: { volume: Number(event.target.value) } })
                  }
                  className="min-w-0 flex-1 cursor-pointer accent-white"
                />
                <span className="w-8 text-right tabular-nums">{volume}%</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
