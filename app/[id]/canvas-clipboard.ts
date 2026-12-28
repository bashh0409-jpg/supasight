import { CANVAS_IMAGE_EXTENSIONS, isCanvasMediaMimeType } from "@/lib/canvas-media";
import {
  getCanvasDescendantItemKeys,
  getCanvasFrameParentMap,
  getCanvasShapeBoxSize,
  getLockedCanvasItemKeys,
  normalizeCanvasItemOrder,
  type CanvasImage,
  type CanvasShape,
  type CanvasSnapshot,
} from "./canvas-model";

export type CanvasClipboard = {
  id: string;
  projectId: string | null;
  roots: string[];
  parents: Map<string, string | null>;
  flowRoots: Set<string>;
  shapes: CanvasShape[];
  images: CanvasImage[];
  itemOrder: string[];
  names: Record<string, string>;
  files: Map<string, File>;
  // Whether the system clipboard holds this copy's marker.
  marked: boolean;
  pastes: number;
  lastPasted: string[];
};

export type CanvasClipboardPlacement = {
  offset: { x: number; y: number };
  // Undefined keeps each layer in its original parent.
  parentKey?: string | null;
};

let clipboard: CanvasClipboard | null = null;

export function getCanvasClipboard() {
  return clipboard;
}

export function setCanvasClipboard(next: CanvasClipboard) {
  clipboard = next;
}

export function getCanvasClipboardMarker(value: CanvasClipboard) {
  const count = value.roots.length;
  return `${count} canvas layer${count === 1 ? "" : "s"} (${value.id})`;
}

const shapeKey = (shape: CanvasShape) => `shape:${shape.id}`;
const imageKey = (image: CanvasImage) => `image:${image.id}`;

export function createCanvasClipboard(
  snapshot: CanvasSnapshot,
  keys: readonly string[],
  projectId: string | null,
  itemNames: Record<string, string>,
): CanvasClipboard | null {
  const { shapes, images } = snapshot;
  const order = normalizeCanvasItemOrder(snapshot.itemOrder, shapes, images);
  const available = new Set(order);
  const parents = getCanvasFrameParentMap(shapes);
  const requested = new Set(keys.filter((key) => available.has(key)));
  const roots = order.filter((key) => {
    if (!requested.has(key)) return false;
    for (let parent = parents.get(key); parent; parent = parents.get(parent)) {
      if (requested.has(parent)) return false;
    }
    return true;
  });
  if (roots.length === 0) return null;

  const included = new Set(roots);
  for (const root of roots) {
    for (const child of getCanvasDescendantItemKeys(shapes, root)) {
      if (available.has(child)) included.add(child);
    }
  }
  const names: Record<string, string> = {};
  for (const key of included) {
    if (itemNames[key]) names[key] = itemNames[key];
  }
  return {
    id: crypto.randomUUID().slice(0, 8),
    projectId,
    roots,
    parents: new Map(roots.map((key) => [key, parents.get(key) ?? null])),
    flowRoots: new Set(
      roots.filter((key) => {
        const parent = parents.get(key);
        return shapes.some((shape) => shapeKey(shape) === parent && shape.kind === "Frame" && shape.autoLayout);
      }),
    ),
    shapes: shapes.filter((shape) => included.has(shapeKey(shape))).map((shape) => ({ ...shape })),
    images: images.filter((image) => included.has(imageKey(image))).map((image) => ({ ...image })),
    itemOrder: order.filter((key) => included.has(key)),
    names,
    files: new Map(),
    marked: false,
    pastes: 0,
    lastPasted: [],
  };
}

export function getCanvasClipboardBounds(
  value: CanvasClipboard,
  measure?: (key: string) => { width: number; height: number } | null,
) {
  const roots = new Set(value.roots);
  const boxes = [
    ...value.shapes
      .filter((shape) => roots.has(shapeKey(shape)))
      .map((shape) => ({
        x: shape.x,
        y: shape.y,
        ...(measure?.(shapeKey(shape)) ?? getCanvasShapeBoxSize(shape)),
      })),
    ...value.images
      .filter((image) => roots.has(imageKey(image)))
      .map((image) => ({
        x: image.x,
        y: image.y,
        width: image.width ?? measure?.(imageKey(image))?.width ?? 256,
        height: image.height ?? measure?.(imageKey(image))?.height ?? 192,
      })),
  ];
  const left = Math.min(...boxes.map((box) => box.x - box.width / 2));
  const right = Math.max(...boxes.map((box) => box.x + box.width / 2));
  const top = Math.min(...boxes.map((box) => box.y - box.height / 2));
  const bottom = Math.max(...boxes.map((box) => box.y + box.height / 2));
  return { x: (left + right) / 2, y: (top + bottom) / 2, width: right - left, height: bottom - top };
}

export function getCanvasDuplicateOffset(
  value: CanvasClipboard,
  snapshot: CanvasSnapshot,
  measure?: (key: string) => { width: number; height: number } | null,
) {
  const frames = new Map(
    snapshot.shapes.flatMap((shape) => (shape.kind === "Frame" ? [[shapeKey(shape), shape] as const] : [])),
  );
  const inFlow = value.roots.every((key) => {
    const parent = value.parents.get(key);
    return parent ? Boolean(frames.get(parent)?.autoLayout) : false;
  });
  if (inFlow) return { x: 0, y: 0 };
  const topLevelFrames = value.roots.every(
    (key) => !value.parents.get(key) && value.shapes.some((shape) => shapeKey(shape) === key && shape.kind === "Frame"),
  );
  if (topLevelFrames) {
    return { x: getCanvasClipboardBounds(value, measure).width + 40, y: 0 };
  }
  return { x: 20, y: 20 };
}

function releaseAutoLayout<T extends CanvasShape | CanvasImage>(item: T): T {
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
}

export function pasteCanvasClipboard(
  snapshot: CanvasSnapshot,
  value: CanvasClipboard,
  placement: CanvasClipboardPlacement,
  ids: { projectId: string | null; nextShapeId: () => number },
) {
  const sameProject = value.projectId === ids.projectId;
  const keyMap = new Map<string, string>();
  for (const shape of value.shapes) keyMap.set(shapeKey(shape), `shape:${ids.nextShapeId()}`);
  for (const image of value.images) keyMap.set(imageKey(image), `image:${crypto.randomUUID()}`);
  const mapped = (key: string) => keyMap.get(key)!;

  const frames = new Map(
    snapshot.shapes.flatMap((shape) => (shape.kind === "Frame" ? [[shapeKey(shape), shape] as const] : [])),
  );
  const locked = getLockedCanvasItemKeys(snapshot.shapes, snapshot.images);
  const usable = (key: string | null | undefined) =>
    key && frames.has(key) && !locked.has(key) ? key : null;
  const parentOf = new Map(
    value.roots.map((key) => [
      key,
      usable(placement.parentKey !== undefined ? placement.parentKey : sameProject ? value.parents.get(key) : null),
    ]),
  );

  const { x: dx, y: dy } = placement.offset;
  const prepare = <T extends CanvasShape | CanvasImage>(item: T, key: string): T => {
    let next = { ...item, x: item.x + dx, y: item.y + dy };
    if (!parentOf.has(key)) return next;
    delete next.locked;
    delete next.hidden;
    const parent = parentOf.get(key);
    if (value.flowRoots.has(key) && (!parent || !frames.get(parent)?.autoLayout)) {
      next = releaseAutoLayout(next);
    }
    return next;
  };

  const newShapes = value.shapes.map((shape): CanvasShape => {
    const key = shapeKey(shape);
    const id = Number(mapped(key).slice("shape:".length));
    const next = prepare({ ...shape, id }, key);
    return next.kind === "Frame"
      ? { ...next, children: (next.children ?? []).filter((child) => keyMap.has(child)).map(mapped) }
      : next;
  });

  const createdAt = new Date().toISOString();
  const imageSources = new Map<string, CanvasImage>();
  const newImages = value.images.map((image): CanvasImage => {
    const key = imageKey(image);
    const id = mapped(key).slice("image:".length);
    imageSources.set(id, image);
    const next = prepare({ ...image, id, createdAt }, key);
    if (image.storagePath && ids.projectId) {
      const extension = isCanvasMediaMimeType(image.mimeType)
        ? CANVAS_IMAGE_EXTENSIONS[image.mimeType]
        : (image.storagePath.split(".").pop() ?? "png");
      next.storageProvider = "r2";
      next.storagePath = `${ids.projectId}/${crypto.randomUUID()}.${extension}`;
    }
    next.sourceFile = value.files.get(image.id) ?? image.sourceFile;
    return next;
  });

  const shapes = snapshot.shapes.map((shape) => {
    if (shape.kind !== "Frame") return shape;
    const key = shapeKey(shape);
    const added = value.roots.filter((root) => parentOf.get(root) === key);
    if (added.length === 0) return shape;
    const children = [...(shape.children ?? [])];
    for (const root of added) {
      const index = sameProject ? children.indexOf(root) : -1;
      if (index >= 0) children.splice(index + 1, 0, mapped(root));
      else children.push(mapped(root));
    }
    return { ...shape, children };
  });

  const itemOrder = normalizeCanvasItemOrder(snapshot.itemOrder, snapshot.shapes, snapshot.images, true);
  const block = value.itemOrder.map(mapped);
  let at = itemOrder.length;
  const anchors = sameProject
    ? value.itemOrder.map((key) => itemOrder.indexOf(key)).filter((index) => index >= 0)
    : [];
  if (placement.parentKey) {
    const inside = [placement.parentKey, ...getCanvasDescendantItemKeys(snapshot.shapes, placement.parentKey)]
      .map((key) => itemOrder.indexOf(key))
      .filter((index) => index >= 0);
    if (inside.length > 0) at = Math.max(...inside) + 1;
  } else if (placement.parentKey === undefined && anchors.length > 0) {
    at = Math.max(...anchors) + 1;
  }
  itemOrder.splice(at, 0, ...block);

  const names: Record<string, string> = {};
  for (const [key, name] of Object.entries(value.names)) {
    if (keyMap.has(key)) names[mapped(key)] = name;
  }

  return {
    snapshot: {
      shapes: [...shapes, ...newShapes],
      images: [...snapshot.images, ...newImages],
      itemOrder,
    } satisfies CanvasSnapshot,
    roots: value.roots.map(mapped),
    keyMap,
    imageSources,
    names,
  };
}
