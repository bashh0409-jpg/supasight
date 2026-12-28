import { useSyncExternalStore } from "react";

let comparing: ReadonlySet<string> = new Set();
const listeners = new Set<() => void>();

export function setCanvasGradeCompare(ids: readonly string[]) {
  comparing = new Set(ids);
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useCanvasGradeCompare(id: string) {
  return useSyncExternalStore(subscribe, () => comparing.has(id), () => false);
}
