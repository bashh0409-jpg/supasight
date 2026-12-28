import { hasCanvasAppearanceChanged } from "@/lib/canvas-appearance";
import { hasCanvasAutoLayoutItemChanged } from "@/lib/canvas-auto-layout";
import {
  hasCanvasLayerTransformChanged,
  withCanvasLayerTransform,
  type CanvasLayerTransform,
  type CanvasLayoutLayer,
} from "@/lib/canvas-layout";
import {
  getCanvasFrameParentMap,
  getCanvasShapeBoxSize,
  isCanvasResizableShape,
  type CanvasImage,
  type CanvasShape,
  hasCanvasLayerLockChanged,
} from "./canvas-model";
import {
  MAX_CANVAS_TEXT_SIZE,
  MIN_CANVAS_TEXT_HEIGHT,
  MIN_CANVAS_TEXT_WIDTH,
} from "./canvas-text";
import {
  isCanvasTextAutoHeight,
  measureCanvasTextHeight,
} from "./canvas-text-layout";

export type CanvasItemSize = { width: number; height: number };

function getTransform(item: CanvasLayerTransform): Required<CanvasLayerTransform> {
  return {
    rotation: item.rotation ?? 0,
    flipX: item.flipX ?? false,
    flipY: item.flipY ?? false,
    constraintX: item.constraintX ?? "start",
    constraintY: item.constraintY ?? "start",
  };
}

export function toCanvasLayoutLayers(
  shapes: CanvasShape[],
  images: CanvasImage[],
  measure?: (key: string) => CanvasItemSize | null,
): CanvasLayoutLayer[] {
  const parents = getCanvasFrameParentMap(shapes);
  const flowParents = new Set(
    shapes
      .filter((shape) => shape.kind === "Frame" && shape.autoLayout)
      .map((shape) => `shape:${shape.id}`),
  );
  const inFlow = (key: string, item: { ignoreAutoLayout?: boolean }) =>
    !item.ignoreAutoLayout && flowParents.has(parents.get(key) ?? "");
  const layers: CanvasLayoutLayer[] = shapes.map((shape) => {
    const key = `shape:${shape.id}`;
    const resizable = isCanvasResizableShape(shape);
    const size =
      (!resizable && measure?.(key)) || getCanvasShapeBoxSize(shape);
    return {
      key,
      parentKey: parents.get(key) ?? null,
      x: shape.x,
      y: shape.y,
      width: size.width,
      height: size.height,
      resizable,
      isFrame: shape.kind === "Frame",
      inFlow: inFlow(key, shape),
      ...getTransform(shape),
    };
  });
  for (const image of images) {
    const key = `image:${image.id}`;
    const measured =
      image.width === null || image.height === null ? measure?.(key) : null;
    const width = image.width ?? measured?.width ?? 192;
    const height = image.height ?? measured?.height ?? 128;
    layers.push({
      key,
      parentKey: parents.get(key) ?? null,
      x: image.x,
      y: image.y,
      width,
      height,
      resizable: true,
      isFrame: false,
      inFlow: inFlow(key, image),
      ...getTransform(image),
    });
  }
  return layers;
}

export function getChangedCanvasImages(
  before: CanvasImage[],
  after: CanvasImage[],
) {
  const previous = new Map(before.map((image) => [image.id, image]));
  return after.filter((image) => {
    const old = previous.get(image.id);
    return (
      old !== undefined &&
      (old.x !== image.x ||
        old.y !== image.y ||
        old.width !== image.width ||
        old.height !== image.height ||
        (hasCanvasLayerTransformChanged(old, image) || hasCanvasAutoLayoutItemChanged(old, image) || hasCanvasLayerLockChanged(old, image) || hasCanvasAppearanceChanged(old, image)))
    );
  });
}

export function applyCanvasLayoutLayers(
  shapes: CanvasShape[],
  images: CanvasImage[],
  before: readonly CanvasLayoutLayer[],
  after: readonly CanvasLayoutLayer[],
  keepTextAutoHeight = false,
) {
  const previous = new Map(before.map((layer) => [layer.key, layer]));
  const next = new Map(after.map((layer) => [layer.key, layer]));

  const changed = (key: string) => {
    const a = previous.get(key);
    const b = next.get(key);
    if (!a || !b) return null;
    const same = (Object.keys(a) as (keyof CanvasLayoutLayer)[]).every(
      (field) => a[field] === b[field],
    );
    return same ? null : { a, b };
  };

  return {
    shapes: shapes.map((shape) => {
      const change = changed(`shape:${shape.id}`);
      if (!change) return shape;
      const { a, b } = change;
      const updated = withCanvasLayerTransform({ ...shape, x: b.x, y: b.y }, b);
      if (!isCanvasResizableShape(updated)) return updated;
      const widthChanged = a.width !== b.width;
      const heightChanged = a.height !== b.height;
      if (!widthChanged && !heightChanged) return updated;
      if (updated.kind === "Text") {
        const text = {
          ...updated,
          width: Math.min(
            MAX_CANVAS_TEXT_SIZE,
            Math.max(MIN_CANVAS_TEXT_WIDTH, Math.round(b.width)),
          ),
          height: Math.min(
            MAX_CANVAS_TEXT_SIZE,
            Math.max(MIN_CANVAS_TEXT_HEIGHT, Math.round(b.height)),
          ),
          autoHeight: heightChanged && !keepTextAutoHeight ? false : updated.autoHeight,
        };
        if (
          !heightChanged &&
          !keepTextAutoHeight &&
          text.sizeUnit !== "fit" &&
          isCanvasTextAutoHeight(text)
        ) {
          text.height = measureCanvasTextHeight(text);
        }
        return text;
      }
      return { ...updated, width: b.width, height: b.height };
    }),
    images: images.map((image) => {
      const change = changed(`image:${image.id}`);
      if (!change) return image;
      const { a, b } = change;
      const updated = withCanvasLayerTransform({ ...image, x: b.x, y: b.y }, b);
      if (a.width === b.width && a.height === b.height) return updated;
      return { ...updated, width: b.width, height: b.height };
    }),
  };
}
