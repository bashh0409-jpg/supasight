"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import type { LayerDrop, SidebarSearchResult } from "./types";

export type LayerDropIndicator = {
  key: string | null;
  position: "above" | "below" | "inside";
  drop: LayerDrop;
};

type Options = {
  layers: SidebarSearchResult[];
  children: Map<string, SidebarSearchResult[]>;
  roots: SidebarSearchResult[];
  selected: string[];
  collapsed?: ReadonlySet<string>;
  onMove: (keys: string[], drop: LayerDrop) => void;
};

export function useLayerDrag(options: Options) {
  const [drag, setDrag] = useState<{
    keys: string[];
    x: number;
    y: number;
    indicator: LayerDropIndicator | null;
  } | null>(null);
  const optionsRef = useRef(options);
  const cleanupRef = useRef<(() => void) | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    optionsRef.current = options;
  });
  useEffect(() => () => cleanupRef.current?.(), []);

  const startDrag = (event: ReactPointerEvent<HTMLElement>, key: string) => {
    if (event.button !== 0 || !event.isPrimary) return;
    const target = event.target as Element;
    if (target.closest("input, [data-layer-lock], [data-layer-action]")) return;
    cleanupRef.current?.();

    const { layers, children, roots, selected } = optionsRef.current;
    const byKey = new Map(layers.map((layer) => [layer.key, layer]));
    const parentOf = (layerKey: string) => {
      const parent = byKey.get(layerKey)?.parentKey;
      return parent && byKey.has(parent) ? parent : null;
    };
    const isLocked = (layerKey: string | null) => {
      for (let current = layerKey; current; current = parentOf(current)) {
        if (byKey.get(current)?.locked) return true;
      }
      return false;
    };
    if (isLocked(key)) return;

    const order: string[] = [];
    const walk = (list: SidebarSearchResult[]) => {
      for (const layer of list) {
        order.push(layer.key);
        walk(children.get(layer.key) ?? []);
      }
    };
    walk(roots);
    const keys = selected.includes(key)
      ? order.filter((layerKey) => selected.includes(layerKey) && !isLocked(layerKey))
      : [key];
    const moving = new Set(keys);
    const isInsideMoving = (layerKey: string | null) => {
      for (let current = layerKey; current; current = parentOf(current)) {
        if (moving.has(current)) return true;
      }
      return false;
    };
    const siblingsOf = (parent: string | null) =>
      parent ? (children.get(parent) ?? []) : roots;

    const findIndicator = (x: number, y: number): LayerDropIndicator | null => {
      const container = scrollRef.current;
      if (!container) return null;
      const bounds = container.getBoundingClientRect();
      if (x < bounds.left || x > bounds.right || y < bounds.top || y > bounds.bottom) {
        return null;
      }
      const rows = [...container.querySelectorAll<HTMLElement>("[data-layer-row]")];
      if (rows.length === 0) return null;
      const first = rows[0].getBoundingClientRect();
      const last = rows[rows.length - 1].getBoundingClientRect();
      if (y < first.top) {
        return {
          key: roots[0].key,
          position: "above",
          drop: { parentKey: null, beforeKey: roots[0].key },
        };
      }
      if (y > last.bottom) {
        return {
          key: roots[roots.length - 1].key,
          position: "below",
          drop: { parentKey: null, beforeKey: null },
        };
      }
      const row =
        rows.find((candidate) => {
          const rect = candidate.getBoundingClientRect();
          return y >= rect.top - 2 && y <= rect.bottom + 2;
        }) ?? null;
      const rowKey = row?.dataset.layerRow;
      const layer = rowKey ? byKey.get(rowKey) : undefined;
      if (!row || !layer) return null;
      const rect = row.getBoundingClientRect();
      const ratio = (y - rect.top) / rect.height;
      const parent = parentOf(layer.key);
      const kids = children.get(layer.key) ?? [];
      const isFrame = layer.category === "Frame";

      let indicator: LayerDropIndicator;
      if (isFrame && ratio > 0.25 && ratio < 0.75) {
        indicator = {
          key: layer.key,
          position: "inside",
          drop: { parentKey: layer.key, beforeKey: kids[0]?.key ?? null },
        };
      } else if (ratio < 0.5) {
        indicator = {
          key: layer.key,
          position: "above",
          drop: { parentKey: parent, beforeKey: layer.key },
        };
      } else if (kids.length > 0 && !optionsRef.current.collapsed?.has(layer.key)) {
        indicator = {
          key: kids[0].key,
          position: "above",
          drop: { parentKey: layer.key, beforeKey: kids[0].key },
        };
      } else {
        // Dragging left of the last child drops after its ancestor instead.
        let anchor = layer.key;
        let anchorParent = parent;
        const left = row.getBoundingClientRect().left;
        let depth = 0;
        while (anchorParent && siblingsOf(anchorParent).at(-1)?.key === anchor) {
          if (x >= left - depth * 26 - 6) break;
          anchor = anchorParent;
          anchorParent = parentOf(anchor);
          depth += 1;
        }
        const siblings = siblingsOf(anchorParent);
        const next = siblings[siblings.findIndex((item) => item.key === anchor) + 1];
        indicator = {
          key: anchor,
          position: "below",
          drop: { parentKey: anchorParent, beforeKey: next?.key ?? null },
        };
      }
      const { parentKey } = indicator.drop;
      if (isInsideMoving(parentKey) || isLocked(parentKey)) return null;
      return indicator;
    };

    const startX = event.clientX;
    const startY = event.clientY;
    const pointerId = event.pointerId;
    let active = false;
    let x = startX;
    let y = startY;
    let frame = 0;
    let indicator: LayerDropIndicator | null = null;

    const update = () => {
      indicator = findIndicator(x, y);
      setDrag({ keys, x, y, indicator });
    };
    const autoScroll = () => {
      const container = scrollRef.current;
      if (container) {
        const bounds = container.getBoundingClientRect();
        const delta =
          y < bounds.top + 24 ? -8 : y > bounds.bottom - 24 ? 8 : 0;
        if (delta && x >= bounds.left && x <= bounds.right) {
          const before = container.scrollTop;
          container.scrollTop += delta;
          if (container.scrollTop !== before) update();
        }
      }
      frame = requestAnimationFrame(autoScroll);
    };
    const onPointerMove = (move: PointerEvent) => {
      if (move.pointerId !== pointerId) return;
      x = move.clientX;
      y = move.clientY;
      if (!active) {
        if (Math.hypot(x - startX, y - startY) < 4) return;
        active = true;
        document.body.style.userSelect = "none";
        frame = requestAnimationFrame(autoScroll);
      }
      update();
    };
    const finish = (commit: boolean) => {
      cleanup();
      if (!active) return;
      const swallow = (click: MouseEvent) => {
        click.stopPropagation();
        click.preventDefault();
      };
      window.addEventListener("click", swallow, true);
      setTimeout(() => window.removeEventListener("click", swallow, true), 0);
      if (commit && indicator) optionsRef.current.onMove(keys, indicator.drop);
    };
    const onPointerUp = (up: PointerEvent) => {
      if (up.pointerId === pointerId) finish(true);
    };
    const onPointerCancel = (cancel: PointerEvent) => {
      if (cancel.pointerId === pointerId) finish(false);
    };
    const onKeyDown = (keyEvent: KeyboardEvent) => {
      if (keyEvent.key !== "Escape" || !active) return;
      keyEvent.stopPropagation();
      finish(false);
    };
    const cleanup = () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerCancel);
      window.removeEventListener("keydown", onKeyDown, true);
      if (active) document.body.style.userSelect = "";
      cleanupRef.current = null;
      setDrag(null);
    };
    cleanupRef.current = cleanup;
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerCancel);
    window.addEventListener("keydown", onKeyDown, true);
  };

  return { drag, startDrag, scrollRef };
}
