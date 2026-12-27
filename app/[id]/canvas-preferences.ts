"use client";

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
