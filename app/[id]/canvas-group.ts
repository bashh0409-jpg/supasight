import { getCanvasShadowExtent } from "@/lib/canvas-appearance";
import { canvasLocalToWorld, getTopLevelCanvasSelection } from "@/lib/canvas-layout";
import { getCanvasItemsByKey } from "./canvas-auto-layout-engine";
import { toCanvasLayoutLayers, type CanvasItemSize } from "./canvas-layout-adapter";
import {
  getCanvasFrameParentMap,
  getLockedCanvasItemKeys,
  normalizeCanvasItemOrder,
  reparentCanvasItems,
  type CanvasShape,
  type CanvasSnapshot,
} from "./canvas-model";

export function groupCanvasItems(
  snapshot: CanvasSnapshot,
  selection: string[],
  id: number,
  measure?: (key: string) => CanvasItemSize | null,
): { snapshot: CanvasSnapshot; key: string } | null {
  const layers = toCanvasLayoutLayers(snapshot.shapes, snapshot.images, measure);
  const keys = getTopLevelCanvasSelection(layers, selection);
  const locked = getLockedCanvasItemKeys(snapshot.shapes, snapshot.images);
  if (keys.length === 0 || keys.some((key) => locked.has(key))) return null;

  const byKey = new Map(layers.map((layer) => [layer.key, layer]));
  const items = getCanvasItemsByKey(snapshot.shapes, snapshot.images);
  const corners = keys.flatMap((key) => {
    const layer = byKey.get(key)!;
    const extent = getCanvasShadowExtent(items.get(key)?.appearance);
    const x = layer.width / 2 + extent;
    const y = layer.height / 2 + extent;
    return [[-x, -y], [x, -y], [x, y], [-x, y]].map(([cx, cy]) => canvasLocalToWorld(layer, { x: cx, y: cy }));
  });
  const left = Math.min(...corners.map((point) => point.x));
  const right = Math.max(...corners.map((point) => point.x));
  const top = Math.min(...corners.map((point) => point.y));
  const bottom = Math.max(...corners.map((point) => point.y));

  const parents = getCanvasFrameParentMap(snapshot.shapes);
  const firstParent = parents.get(keys[0]) ?? null;
  const parentKey = keys.every((key) => (parents.get(key) ?? null) === firstParent) ? firstParent : null;
  const order = normalizeCanvasItemOrder(snapshot.itemOrder, snapshot.shapes, snapshot.images, true);
  const parent = snapshot.shapes.find((shape) => `shape:${shape.id}` === parentKey);
  const flow = parent?.kind === "Frame" && parent.autoLayout ? (parent.children ?? []) : order;
  const children = flow.filter((key) => keys.includes(key));
  const key = `shape:${id}`;
  const group: CanvasShape = {
    id,
    kind: "Frame",
    name: "Group",
    fill: "rgba(255, 255, 255, 0)",
    x: (left + right) / 2,
    y: (top + bottom) / 2,
    width: Math.max(1, right - left),
    height: Math.max(1, bottom - top),
    children,
  };

  const shapes = reparentCanvasItems(snapshot.shapes, null, keys).map((shape) => {
    if (shape.kind !== "Frame" || `shape:${shape.id}` !== parentKey) return shape;
    const original = parent?.kind === "Frame" ? (parent.children ?? []) : [];
    const at = original.findIndex((child) => keys.includes(child));
    const next = [...(shape.children ?? [])];
    next.splice(Math.max(0, at), 0, key);
    return { ...shape, children: next };
  });
  const topIndex = Math.max(...keys.map((child) => order.indexOf(child)));
  const itemOrder = [...order];
  itemOrder.splice(topIndex + 1, 0, key);
  return { snapshot: { ...snapshot, shapes: [...shapes, group], itemOrder }, key };
}

export function ungroupCanvasItems(snapshot: CanvasSnapshot, key: string) {
  const frame = snapshot.shapes.find((shape) => `shape:${shape.id}` === key);
  if (frame?.kind !== "Frame") return null;
  const locked = getLockedCanvasItemKeys(snapshot.shapes, snapshot.images);
  if (locked.has(key)) return null;
  const parents = getCanvasFrameParentMap(snapshot.shapes);
  const children = (frame.children ?? []).filter((child) => parents.get(child) === key);
  const parentKey = parents.get(key);
  const shapes = snapshot.shapes
    .filter((shape) => shape.id !== frame.id)
    .map((shape) =>
      shape.kind === "Frame" && `shape:${shape.id}` === parentKey
        ? { ...shape, children: (shape.children ?? []).flatMap((child) => (child === key ? children : [child])) }
        : shape,
    );
  const order = normalizeCanvasItemOrder(snapshot.itemOrder, snapshot.shapes, snapshot.images, true);
  const inside = order.filter((child) => children.includes(child));
  const itemOrder = order.flatMap((item) =>
    item === key ? inside : children.includes(item) ? [] : [item],
  );
  return { snapshot: { ...snapshot, shapes, itemOrder }, keys: children };
}
