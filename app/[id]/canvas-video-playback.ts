import { useEffect } from "react";
import { getCanvasAudioRange, getCanvasVideoRange, type CanvasVideoClip } from "@/lib/canvas-appearance";

// While a trim handle is dragged the video previews frames outside the saved range.
const previewing = new WeakSet<HTMLVideoElement>();

export function setCanvasVideoTrimPreview(video: HTMLVideoElement, active: boolean) {
  if (active) previewing.add(video);
  else previewing.delete(video);
}

export function getCanvasVideoDuration(video: HTMLVideoElement) {
  return Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
}

type PendingSeek = { time: number; preview: boolean };

const pendingSeeks = new WeakMap<HTMLVideoElement, PendingSeek>();
const seekFlushBound = new WeakSet<HTMLVideoElement>();

function flushCanvasVideoSeek(video: HTMLVideoElement) {
  const pending = pendingSeeks.get(video);
  if (!pending || video.seeking) return;
  pendingSeeks.delete(video);
  if (Math.abs(video.currentTime - pending.time) < 0.001) {
    if (pendingSeeks.has(video)) flushCanvasVideoSeek(video);
    return;
  }
  if (pending.preview && typeof video.fastSeek === "function") video.fastSeek(pending.time);
  else video.currentTime = pending.time;
}

function bindCanvasVideoSeekFlush(video: HTMLVideoElement) {
  if (seekFlushBound.has(video)) return;
  seekFlushBound.add(video);
  video.addEventListener("seeked", () => flushCanvasVideoSeek(video));
}

export function seekCanvasVideo(video: HTMLVideoElement, time: number, preview = false) {
  bindCanvasVideoSeekFlush(video);
  pendingSeeks.set(video, { time, preview });
  flushCanvasVideoSeek(video);
}

let scrubbing = false;

export function setCanvasVideoScrubbing(active: boolean) {
  scrubbing = active;
}

export function isCanvasVideoScrubbing() {
  return scrubbing;
}

export function waitForCanvasVideoScrub() {
  if (!scrubbing) return Promise.resolve();
  return new Promise<void>((resolve) => {
    const tick = () => {
      if (!scrubbing) resolve();
      else setTimeout(tick, 40);
    };
    tick();
  });
}

export function setCanvasVideoMuted(video: HTMLVideoElement, muted: boolean) {
  video.muted = muted;
}

function applyCanvasVideoClip(video: HTMLVideoElement, clip: CanvasVideoClip) {
  const speed = clip.speed ?? 1;
  video.defaultPlaybackRate = speed;
  video.playbackRate = speed;
  const duration = getCanvasVideoDuration(video);
  if (!duration || (clip.start === undefined && clip.end === undefined)) return;
  const range = getCanvasVideoRange(clip, duration);
  let frame = 0;
  const enforce = () => {
    if (previewing.has(video)) return;
    const time = video.currentTime;
    if (time < range.start - 0.02) video.currentTime = range.start;
    else if (video.paused) {
      if (time > range.end + 0.02) video.currentTime = range.end;
    } else if (time >= range.end && range.end < duration) {
      video.currentTime = range.start;
    }
  };
  const tick = () => {
    enforce();
    frame = video.paused ? 0 : requestAnimationFrame(tick);
  };
  const onPlay = () => {
    if (video.currentTime >= range.end - 0.02) video.currentTime = range.start;
    if (!frame) frame = requestAnimationFrame(tick);
  };
  video.addEventListener("play", onPlay);
  video.addEventListener("timeupdate", enforce);
  video.addEventListener("seeked", enforce);
  enforce();
  if (!video.paused) frame = requestAnimationFrame(tick);
  return () => {
    cancelAnimationFrame(frame);
    video.removeEventListener("play", onPlay);
    video.removeEventListener("timeupdate", enforce);
    video.removeEventListener("seeked", enforce);
  };
}

export function setCanvasVideoVolume(video: HTMLVideoElement, volume: number) {
  video.volume = Math.min(1, Math.max(0, volume / 100));
}

function applyCanvasAudioClip(video: HTMLVideoElement, clip: CanvasVideoClip) {
  const volume = clip.volume ?? 100;
  const duration = getCanvasVideoDuration(video);
  if (!duration || (clip.audioStart === undefined && clip.audioEnd === undefined)) {
    setCanvasVideoVolume(video, volume);
    return;
  }
  const range = getCanvasAudioRange(clip, duration);
  let frame = 0;
  const enforce = () => {
    const time = video.currentTime;
    const audible = time >= range.start && (time < range.end || range.end >= duration);
    setCanvasVideoVolume(video, audible ? volume : 0);
  };
  const tick = () => {
    enforce();
    frame = video.paused ? 0 : requestAnimationFrame(tick);
  };
  const onPlay = () => {
    enforce();
    if (!frame) frame = requestAnimationFrame(tick);
  };
  video.addEventListener("play", onPlay);
  video.addEventListener("timeupdate", enforce);
  video.addEventListener("seeked", enforce);
  enforce();
  if (!video.paused) frame = requestAnimationFrame(tick);
  return () => {
    cancelAnimationFrame(frame);
    video.removeEventListener("play", onPlay);
    video.removeEventListener("timeupdate", enforce);
    video.removeEventListener("seeked", enforce);
  };
}

export function useCanvasVideoClip(video: HTMLVideoElement | null, clip: CanvasVideoClip | undefined) {
  const start = clip?.start;
  const end = clip?.end;
  const speed = clip?.speed ?? 1;
  const audioStart = clip?.audioStart;
  const audioEnd = clip?.audioEnd;
  const volume = clip?.volume ?? 100;
  useEffect(() => {
    if (!video) return;
    return applyCanvasVideoClip(video, { start, end, speed });
  }, [video, start, end, speed]);
  useEffect(() => {
    if (!video) return;
    return applyCanvasAudioClip(video, { audioStart, audioEnd, volume });
  }, [video, audioStart, audioEnd, volume]);
}
