"use client";

import {
  getCanvasAutoLayoutCss,
  getCanvasFlexChildCss,
  getCanvasFlexRootCss,
  type CanvasAutoLayout,
  type CanvasAutoLayoutItem,
  type CanvasSizing,
} from "@/lib/canvas-auto-layout";
import {
  canvasLocalToWorld,
  canvasWorldToLocal,
  normalizeCanvasRotation,
  resizeCanvasFrame,
  type CanvasLayoutLayer,
} from "@/lib/canvas-layout";
import {
  applyCanvasLayoutLayers,
  toCanvasLayoutLayers,
  type CanvasItemSize,
} from "./canvas-layout-adapter";
import {
  getCanvasDescendantItemKeys,
  getCanvasFrameParentMap,
  getCanvasShapeBoxSize,
  isCanvasResizableShape,
  type CanvasImage,
  type CanvasShape,
} from "./canvas-model";
import {
  getCanvasTextTypography,
  MAX_CANVAS_TEXT_SIZE,
  MIN_CANVAS_TEXT_HEIGHT,
  MIN_CANVAS_TEXT_WIDTH,
  type CanvasTextShape,
} from "./canvas-text";
import { measureCanvasTextHeight, measureCanvasTextWidth } from "./canvas-text-layout";

export type CanvasFrameShape = Extract<CanvasShape, { kind: "Frame" }>;
type CanvasItem = CanvasShape | CanvasImage;

export function getCanvasAutoLayoutFrame(shape: CanvasShape | undefined) {
  return shape?.kind === "Frame" && shape.autoLayout ? shape : null;
}

export function canCanvasItemHug(item: CanvasItem) {
  if (!("kind" in item)) return false;
  if (item.kind === "Frame") return Boolean(item.autoLayout);
  return item.kind === "Text" && getCanvasTextTypography(item).sizeUnit !== "fit";
}

export function canCanvasItemResize(item: CanvasItem) {
  return !("kind" in item) || isCanvasResizableShape(item);
}

export function getEffectiveCanvasSizing(
  item: CanvasItem,
  axis: "X" | "Y",
  inFlow: boolean,
): CanvasSizing {
  const sizing = item[`sizing${axis}`] ?? "fixed";
  if (sizing === "hug") {
    if (!canCanvasItemHug(item)) return "fixed";
    return inFlow || ("kind" in item && item.kind === "Frame") ? "hug" : "fixed";
  }
  if (sizing === "fill") return inFlow && canCanvasItemResize(item) ? "fill" : "fixed";
  return "fixed";
}

export function getCanvasFlowChildren(
  frame: CanvasFrameShape,
  items: ReadonlyMap<string, CanvasItem>,
  parents: ReadonlyMap<string, string>,
) {
  const frameKey = `shape:${frame.id}`;
  return (frame.children ?? []).filter((key) => {
    const item = items.get(key);
    return item && parents.get(key) === frameKey && !item.ignoreAutoLayout && !item.hidden;
  });
}

export function getCanvasItemsByKey(shapes: CanvasShape[], images: CanvasImage[]) {
  const items = new Map<string, CanvasItem>();
  for (const shape of shapes) items.set(`shape:${shape.id}`, shape);
  for (const image of images) items.set(`image:${image.id}`, image);
  return items;
}

let host: HTMLDivElement | null = null;
function getHost() {
  if (host?.isConnected) return host;
  host = document.createElement("div");
  host.setAttribute("aria-hidden", "true");
  host.dataset.canvasAutoLayoutEngine = "";
  Object.assign(host.style, {
    position: "fixed",
    left: "-100000px",
    top: "0",
    width: "0",
    height: "0",
    overflow: "hidden",
    visibility: "hidden",
    pointerEvents: "none",
    contain: "layout style",
  });
  document.body.append(host);
  return host;
}

const round = (value: number) => Math.round(value * 100) / 100;

type Node = {
  key: string;
  item: CanvasItem;
  element: HTMLDivElement;
  width: number;
  height: number;
  sizingX: CanvasSizing;
  sizingY: CanvasSizing;
  rotated: boolean;
  children: Node[];
};

export function applyCanvasAutoLayout(
  shapes: CanvasShape[],
  images: CanvasImage[],
  options: {
    measure?: (key: string) => CanvasItemSize | null;
    floating?: ReadonlySet<string>;
    textDraft?: { id: number; text: string; runs: CanvasTextShape["runs"] } | null;
  } = {},
) {
  const frames = shapes.filter(
    (shape): shape is CanvasFrameShape =>
      shape.kind === "Frame" && Boolean(shape.autoLayout),
  );
  if (frames.length === 0 || typeof document === "undefined") {
    return { shapes, images };
  }

  const items = getCanvasItemsByKey(shapes, images);
  const parents = getCanvasFrameParentMap(shapes);
  const floating = options.floating ?? new Set<string>();
  const textOf = (shape: CanvasTextShape): CanvasTextShape =>
    options.textDraft?.id === shape.id
      ? { ...shape, text: options.textDraft.text, runs: options.textDraft.runs }
      : shape;

  const sizeOf = (key: string, item: CanvasItem): CanvasItemSize => {
    if ("kind" in item) {
      if (isCanvasResizableShape(item)) return { width: item.width, height: item.height };
      return options.measure?.(key) ?? getCanvasShapeBoxSize(item);
    }
    if (item.width !== null && item.height !== null) {
      return { width: item.width, height: item.height };
    }
    return options.measure?.(key) ?? { width: 192, height: 128 };
  };

  const visited = new Set<string>();
  const build = (
    key: string,
    item: CanvasItem,
    parent: { node: Node; layout: CanvasAutoLayout } | null,
  ): Node => {
    visited.add(key);
    const element = document.createElement("div");
    let { width, height } = sizeOf(key, item);
    const relative = parent
      ? normalizeCanvasRotation((item.rotation ?? 0) - (parent.node.item.rotation ?? 0))
      : 0;
    const rotated = relative !== 0 && relative !== 180;
    const sizingX = rotated ? "fixed" : getEffectiveCanvasSizing(item, "X", Boolean(parent));
    const sizingY = rotated ? "fixed" : getEffectiveCanvasSizing(item, "Y", Boolean(parent));
    const frame = "kind" in item ? getCanvasAutoLayoutFrame(item) : null;

    if ("kind" in item && item.kind === "Text") {
      const text = textOf(item);
      if (sizingX === "hug" || (sizingX === "fill" && parent?.node.sizingX === "hug")) {
        width = measureCanvasTextWidth(text);
      }
      if (sizingY === "hug" || (sizingY === "fill" && parent?.node.sizingY === "hug")) {
        height = measureCanvasTextHeight({ ...text, width });
      }
    }

    let boxWidth = width;
    let boxHeight = height;
    if (rotated) {
      const radians = (relative * Math.PI) / 180;
      const cos = Math.abs(Math.cos(radians));
      const sin = Math.abs(Math.sin(radians));
      boxWidth = width * cos + height * sin;
      boxHeight = width * sin + height * cos;
    }

    const node: Node = {
      key,
      item,
      element,
      width,
      height,
      sizingX,
      sizingY,
      rotated,
      children: [],
    };

    if (parent) {
      if (frame?.autoLayout) Object.assign(element.style, getCanvasAutoLayoutCss(frame.autoLayout));
      Object.assign(
        element.style,
        getCanvasFlexChildCss(parent.layout, parent.node, {
          width: boxWidth,
          height: boxHeight,
          sizingX,
          sizingY,
          canHugX: Boolean(frame),
          canHugY: Boolean(frame),
        }),
      );
    } else if (frame?.autoLayout) {
      Object.assign(
        element.style,
        getCanvasFlexRootCss(frame.autoLayout, { width, height, sizingX, sizingY }),
        { position: "absolute", left: "0", top: "0" },
      );
    }

    if (frame?.autoLayout && !rotated) {
      for (const childKey of getCanvasFlowChildren(frame, items, parents)) {
        if (visited.has(childKey)) continue;
        const child = build(childKey, items.get(childKey)!, {
          node,
          layout: frame.autoLayout,
        });
        node.children.push(child);
        element.append(child.element);
      }
    }
    return node;
  };

  // Roots are auto layout frames that are not themselves in another flow.
  const isNested = (frame: CanvasFrameShape) => {
    const parentKey = parents.get(`shape:${frame.id}`);
    const parent = parentKey ? items.get(parentKey) : undefined;
    if (!parent || !("kind" in parent) || !getCanvasAutoLayoutFrame(parent)) return false;
    if (frame.ignoreAutoLayout || frame.hidden) return false;
    const relative = normalizeCanvasRotation((frame.rotation ?? 0) - (parent.rotation ?? 0));
    return relative === 0 || relative === 180;
  };

  const roots = frames.filter((frame) => !isNested(frame));
  const depth = (key: string) => {
    let count = 0;
    for (let p = parents.get(key); p && count < 100; p = parents.get(p)) count += 1;
    return count;
  };
  roots.sort((a, b) => depth(`shape:${a.id}`) - depth(`shape:${b.id}`));

  const container = getHost();
  let nextShapes = shapes;
  let nextImages = images;

  for (const rootShape of roots) {
    const rootKey = `shape:${rootShape.id}`;
    if (visited.has(rootKey)) continue;
    const current = getCanvasItemsByKey(nextShapes, nextImages);
    for (const [key, item] of current) items.set(key, item);
    const root = build(rootKey, items.get(rootKey)!, null);
    container.replaceChildren(root.element);

    // Text that fills its width and hugs its height depends on the filled width.
    const refitText = (node: Node) => {
      for (const child of node.children) {
        const item = child.item;
        if (
          "kind" in item &&
          item.kind === "Text" &&
          child.sizingX === "fill" &&
          child.sizingY === "hug"
        ) {
          const width = Math.min(
            MAX_CANVAS_TEXT_SIZE,
            Math.max(MIN_CANVAS_TEXT_WIDTH, Math.round(child.element.getBoundingClientRect().width)),
          );
          child.element.style.height = `${measureCanvasTextHeight({ ...textOf(item), width })}px`;
        }
        refitText(child);
      }
    };
    refitText(root);

    const before = toCanvasLayoutLayers(nextShapes, nextImages, options.measure);
    let after: CanvasLayoutLayer[] = before.map((layer) => ({ ...layer }));
    const layerOf = (key: string) => after.find((layer) => layer.key === key)!;

    const place = (key: string, bounds: { x: number; y: number; width: number; height: number }, carry: boolean) => {
      const layer = layerOf(key);
      const resized =
        Math.abs(layer.width - bounds.width) > 0.01 ||
        Math.abs(layer.height - bounds.height) > 0.01;
      if (carry && layer.isFrame && resized) {
        after = resizeCanvasFrame(after, key, bounds);
        return;
      }
      const dx = bounds.x - layer.x;
      const dy = bounds.y - layer.y;
      Object.assign(layer, bounds);
      if (carry && layer.isFrame && (dx !== 0 || dy !== 0)) {
        const descendants = getCanvasDescendantItemKeys(nextShapes, key);
        for (const other of after) {
          if (!descendants.has(other.key)) continue;
          other.x += dx;
          other.y += dy;
        }
      }
    };

    const measureNode = (node: Node) => {
      const rect = node.element.getBoundingClientRect();
      let width = node.rotated ? node.width : round(rect.width);
      let height = node.rotated ? node.height : round(rect.height);
      if ("kind" in node.item && node.item.kind === "Text" && !node.rotated) {
        width = Math.min(MAX_CANVAS_TEXT_SIZE, Math.max(MIN_CANVAS_TEXT_WIDTH, Math.round(width)));
        height = Math.min(MAX_CANVAS_TEXT_SIZE, Math.max(MIN_CANVAS_TEXT_HEIGHT, Math.round(height)));
      }
      return { rect, width: Math.max(1, width), height: Math.max(1, height) };
    };

    const rootBox = measureNode(root);
    const rootLayer = layerOf(rootKey);
    // Keep the top-left corner fixed when a root frame hugs its contents.
    const rootCenter = canvasLocalToWorld(rootLayer, {
      x: (rootBox.width - rootLayer.width) / 2,
      y: (rootBox.height - rootLayer.height) / 2,
    });
    place(
      rootKey,
      { x: round(rootCenter.x), y: round(rootCenter.y), width: rootBox.width, height: rootBox.height },
      true,
    );

    const walk = (node: Node, rect: DOMRect) => {
      const parentLayer = { ...layerOf(node.key) };
      for (const child of node.children) {
        const box = measureNode(child);
        const center = canvasLocalToWorld(parentLayer, {
          x: box.rect.left - rect.left + box.rect.width / 2 - rect.width / 2,
          y: box.rect.top - rect.top + box.rect.height / 2 - rect.height / 2,
        });
        const current = layerOf(child.key);
        const isFloating = floating.has(child.key);
        place(
          child.key,
          {
            x: isFloating ? current.x : round(center.x),
            y: isFloating ? current.y : round(center.y),
            width: box.width,
            height: box.height,
          },
          true,
        );
        walk(child, box.rect);
      }
    };
    walk(root, rootBox.rect);

    const applied = applyCanvasLayoutLayers(nextShapes, nextImages, before, after, true);
    nextShapes = applied.shapes;
    nextImages = applied.images;
  }
  container.replaceChildren();
  return {
    shapes: nextShapes.some((shape, index) => shape !== shapes[index]) ? nextShapes : shapes,
    images: nextImages.some((image, index) => image !== images[index]) ? nextImages : images,
  };
}

export function getCanvasAutoLayoutSlots(
  frame: CanvasFrameShape,
  items: ReadonlyMap<string, CanvasItem>,
  keys: readonly string[],
  measure?: (key: string) => CanvasItemSize | null,
) {
  return keys.map((key) => {
    const item = items.get(key)!;
    const size =
      "kind" in item
        ? isCanvasResizableShape(item)
          ? item
          : (measure?.(key) ?? getCanvasShapeBoxSize(item))
        : item.width !== null && item.height !== null
          ? { width: item.width, height: item.height }
          : (measure?.(key) ?? { width: 192, height: 128 });
    const local = canvasWorldToLocal(frame, item);
    return { key, x: local.x, y: local.y, width: size.width, height: size.height };
  });
}

export function isCanvasItemInFlow(
  key: string,
  item: CanvasAutoLayoutItem,
  shapes: CanvasShape[],
) {
  if (item.ignoreAutoLayout) return false;
  const parentKey = getCanvasFrameParentMap(shapes).get(key);
  return Boolean(
    parentKey &&
      getCanvasAutoLayoutFrame(shapes.find((shape) => `shape:${shape.id}` === parentKey)),
  );
}
