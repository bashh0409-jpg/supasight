import { useSyncExternalStore } from "react";

const storageKey = "framer-canvas-sidebar-open";
const subscribers = new Set<() => void>();
let fallbackValue = false;
let storageWriteFailed = false;
let storageReadErrorReported = false;
let storageWriteErrorReported = false;

function getSnapshot() {
  if (typeof window === "undefined") return false;

  try {
    const savedValue = window.localStorage.getItem(storageKey);
    if (savedValue === "true") return true;
    if (savedValue === "false") return false;
    return storageWriteFailed ? fallbackValue : false;
  } catch (error) {
    if (!storageReadErrorReported) {
      console.error("Unable to read the sidebar preference from local storage.", error);
      storageReadErrorReported = true;
    }
    return fallbackValue;
  }
}

function subscribe(listener: () => void) {
  subscribers.add(listener);
  const handleStorage = (event: StorageEvent) => {
    if (event.key === storageKey || event.key === null) listener();
  };
  window.addEventListener("storage", handleStorage);

  return () => {
    subscribers.delete(listener);
    window.removeEventListener("storage", handleStorage);
  };
}

function setSnapshot(
  value: boolean | ((currentValue: boolean) => boolean),
) {
  const nextValue =
    typeof value === "function" ? value(getSnapshot()) : value;
  fallbackValue = nextValue;

  try {
    window.localStorage.setItem(storageKey, String(nextValue));
    storageWriteFailed = false;
  } catch (error) {
    storageWriteFailed = true;
    if (!storageWriteErrorReported) {
      console.error("Unable to save the sidebar preference to local storage.", error);
      storageWriteErrorReported = true;
    }
  }

  subscribers.forEach((listener) => listener());
}

export function useSidebarPreference() {
  const sidebarOpen = useSyncExternalStore(subscribe, getSnapshot, () => false);
  return { sidebarOpen, setSidebarOpen: setSnapshot };
}
