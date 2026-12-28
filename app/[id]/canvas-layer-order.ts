import {
  getCanvasDescendantItemKeys,
  getCanvasFrameParentMap,
  getLockedCanvasItemKeys,
  type CanvasImage,
  type CanvasShape,
  type CanvasSnapshot,
} from "./canvas-model";

export type CanvasLayerDrop = {
  parentKey: string | null;
  // The sibling shown directly below the dropped layers, or null for the bottom.
  beforeKey: string | null;
};

type Frame = Extract<CanvasShape, { kind: "Frame" }>;

export function getCanvasLayerSiblings(
  shapes: CanvasShape[],
  images: CanvasImage[],
  itemOrder: string[],
  parentKey: string | null,
) {
  const parents = getCanvasFrameParentMap(shapes);
  const keys = new Set([
    ...shapes.map((shape) => `shape:${shape.id}`),
    ...images.map((image) => `image:${image.id}`),
  ]);
  const ordered = itemOrder.filter((key) => keys.has(key));
  const seen = new Set(ordered);
  for (const key of keys) if (!seen.has(key)) ordered.push(key);
  const siblings = ordered
    .filter((key) => (parents.get(key) ?? null) === parentKey)
    .reverse();
  const parent = parentKey
    ? shapes.find((shape) => `shape:${shape.id}` === parentKey)
    : undefined;
  if (parent?.kind === "Frame" && parent.autoLayout) {
    const flow = new Map((parent.children ?? []).map((key, index) => [key, index]));
    return siblings.sort((a, b) => (flow.get(a) ?? 0) - (flow.get(b) ?? 0));
  }
  return siblings;
}

export function moveCanvasLayers(
  snapshot: CanvasSnapshot,
  keys: readonly string[],
  drop: CanvasLayerDrop,
): CanvasSnapshot | null {
  const { shapes, images, itemOrder } = snapshot;
  const items = new Map<string, CanvasShape | CanvasImage>([
    ...shapes.map((shape) => [`shape:${shape.id}`, shape] as const),
    ...images.map((image) => [`image:${image.id}`, image] as const),
  ]);
  const parents = getCanvasFrameParentMap(shapes);
  const locked = getLockedCanvasItemKeys(shapes, images);
  const requested = new Set(keys.filter((key) => items.has(key)));
  const moving = [...requested].filter((key) => {
    for (let parent = parents.get(key); parent; parent = parents.get(parent)) {
      if (requested.has(parent)) return false;
    }
    return true;
  });
  if (moving.length === 0 || moving.some((key) => locked.has(key))) return null;

  const { parentKey } = drop;
  const parent = parentKey ? items.get(parentKey) : undefined;
  if (parentKey && (!parent || !("kind" in parent) || parent.kind !== "Frame" || locked.has(parentKey))) {
    return null;
  }
  for (const key of moving) {
    if (key === parentKey) return null;
    if (parentKey && getCanvasDescendantItemKeys(shapes, key).has(parentKey)) return null;
  }

  const movingSet = new Set(moving);
  const current = getCanvasLayerSiblings(shapes, images, itemOrder, parentKey);
  let beforeKey = drop.beforeKey;
  if (beforeKey && movingSet.has(beforeKey)) {
    const start = current.indexOf(beforeKey);
    beforeKey = current.slice(start + 1).find((key) => !movingSet.has(key)) ?? null;
  }
  const siblings = current.filter((key) => !movingSet.has(key));
  const index = beforeKey ? siblings.indexOf(beforeKey) : siblings.length;
  if (index < 0) return null;
  const next = [...siblings.slice(0, index), ...moving, ...siblings.slice(index)];
  if (next.length === current.length && next.every((key, i) => key === current[i])) {
    return null;
  }

  const frame = parent as Frame | undefined;
  const nextShapes = shapes.map((shape) => {
    if (shape.kind !== "Frame") return shape;
    const children = shape.children ?? [];
    if (frame && shape.id === frame.id) {
      const unloaded = children.filter((key) => !items.has(key));
      const flow = frame.autoLayout
        ? next
        : [
            ...children.filter((key) => items.has(key)),
            ...moving.filter((key) => !children.includes(key)),
          ];
      const updated = [...flow, ...unloaded];
      return updated.length === children.length && updated.every((key, i) => key === children[i])
        ? shape
        : { ...shape, children: updated };
    }
    return children.some((key) => movingSet.has(key))
      ? { ...shape, children: children.filter((key) => !movingSet.has(key)) }
      : shape;
  });

  // Leaving an auto layout frame drops the settings that only apply inside it.
  const leaving = new Set(
    moving.filter((key) => {
      const previous = parents.get(key);
      if (!previous || previous === parentKey || frame?.autoLayout) return false;
      const old = items.get(previous);
      return Boolean(old && "kind" in old && old.kind === "Frame" && old.autoLayout);
    }),
  );
  const release = <T extends CanvasShape | CanvasImage>(item: T): T => {
    const updated = { ...item };
    delete updated.ignoreAutoLayout;
    if ("kind" in updated && updated.kind === "Text") {
      delete updated.sizingX;
      delete updated.sizingY;
    } else {
      if (updated.sizingX === "fill") delete updated.sizingX;
      if (updated.sizingY === "fill") delete updated.sizingY;
    }
    return updated;
  };

  let nextOrder = itemOrder;
  if (!frame?.autoLayout) {
    const rest = itemOrder.filter((key) => !movingSet.has(key));
    const block = [...moving].reverse();
    const below = next[index + moving.length];
    const above = next[index - 1];
    const at = below
      ? rest.indexOf(below) + 1
      : above
        ? rest.indexOf(above)
        : parentKey
          ? rest.indexOf(parentKey) + 1
          : rest.length;
    rest.splice(Math.max(0, at), 0, ...block);
    nextOrder = rest;
  }

  return {
    shapes: nextShapes.map((shape) => (leaving.has(`shape:${shape.id}`) ? release(shape) : shape)),
    images: images.map((image) => (leaving.has(`image:${image.id}`) ? release(image) : image)),
    itemOrder: nextOrder,
  };
}
