export const CANVAS_CONSTRAINTS = [
  "start",
  "end",
  "stretch",
  "center",
  "scale",
] as const;
export type CanvasConstraint = (typeof CANVAS_CONSTRAINTS)[number];

export type CanvasLayerTransform = {
  rotation?: number;
  flipX?: boolean;
  flipY?: boolean;
  constraintX?: CanvasConstraint;
  constraintY?: CanvasConstraint;
};

export const CANVAS_LAYER_TRANSFORM_FIELDS = [
  "rotation",
  "flipX",
  "flipY",
  "constraintX",
  "constraintY",
] as const;

export type CanvasLayoutLayer = Required<CanvasLayerTransform> & {
  key: string;
  parentKey: string | null;
  x: number;
  y: number;
  width: number;
  height: number;
  resizable: boolean;
  isFrame: boolean;
  inFlow?: boolean;
};

export type CanvasAlignment =
  | "left"
  | "center"
  | "right"
  | "top"
  | "middle"
  | "bottom";

type Point = { x: number; y: number };
type Bounds = { left: number; top: number; right: number; bottom: number };

function round(value: number) {
  return Math.round(value * 1000) / 1000;
}

export function normalizeCanvasRotation(value: number) {
  const wrapped = ((((value + 180) % 360) + 360) % 360) - 180;
  return round(wrapped === -180 ? 180 : wrapped);
}

export function normalizeCanvasLayerTransform(
  value: unknown,
): CanvasLayerTransform {
  if (typeof value !== "object" || value === null) return {};
  const source = value as Record<string, unknown>;
  const result: CanvasLayerTransform = {};
  if (typeof source.rotation === "number" && Number.isFinite(source.rotation)) {
    const rotation = normalizeCanvasRotation(source.rotation);
    if (rotation !== 0) result.rotation = rotation;
  }
  if (source.flipX === true) result.flipX = true;
  if (source.flipY === true) result.flipY = true;
  for (const field of ["constraintX", "constraintY"] as const) {
    const constraint = CANVAS_CONSTRAINTS.find((item) => item === source[field]);
    if (constraint && constraint !== "start") result[field] = constraint;
  }
  return result;
}

export function withCanvasLayerTransform<T extends CanvasLayerTransform>(
  item: T,
  transform: CanvasLayerTransform,
): T {
  const next = { ...item };
  for (const field of CANVAS_LAYER_TRANSFORM_FIELDS) delete next[field];
  return Object.assign(next, normalizeCanvasLayerTransform(transform));
}

export function hasCanvasLayerTransformChanged(
  left: CanvasLayerTransform,
  right: CanvasLayerTransform,
) {
  const a = normalizeCanvasLayerTransform(left);
  const b = normalizeCanvasLayerTransform(right);
  return CANVAS_LAYER_TRANSFORM_FIELDS.some((field) => a[field] !== b[field]);
}

export function isCanvasLayerTransformed(item: CanvasLayerTransform) {
  return Boolean(item.rotation || item.flipX || item.flipY);
}

export function getCanvasLayerCssTransform(item: CanvasLayerTransform) {
  if (!isCanvasLayerTransformed(item)) return undefined;
  return `rotate(${item.rotation ?? 0}deg) scale(${item.flipX ? -1 : 1}, ${item.flipY ? -1 : 1})`;
}

export function rotateCanvasPoint(point: Point, degrees: number): Point {
  const radians = (degrees * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  return {
    x: point.x * cos - point.y * sin,
    y: point.x * sin + point.y * cos,
  };
}

export function canvasLocalToWorld(
  layer: CanvasLayerTransform & Point,
  local: Point,
): Point {
  const rotated = rotateCanvasPoint(
    { x: layer.flipX ? -local.x : local.x, y: layer.flipY ? -local.y : local.y },
    layer.rotation ?? 0,
  );
  return { x: layer.x + rotated.x, y: layer.y + rotated.y };
}

export function canvasWorldToLocal(
  layer: CanvasLayerTransform & Point,
  world: Point,
): Point {
  const rotated = rotateCanvasPoint(
    { x: world.x - layer.x, y: world.y - layer.y },
    -(layer.rotation ?? 0),
  );
  return {
    x: layer.flipX ? -rotated.x : rotated.x,
    y: layer.flipY ? -rotated.y : rotated.y,
  };
}

const WORLD: CanvasLayoutLayer = {
  key: "",
  parentKey: null,
  x: 0,
  y: 0,
  width: 0,
  height: 0,
  resizable: false,
  isFrame: true,
  rotation: 0,
  flipX: false,
  flipY: false,
  constraintX: "start",
  constraintY: "start",
};

function indexLayers(layers: readonly CanvasLayoutLayer[]) {
  return new Map(layers.map((layer) => [layer.key, { ...layer }]));
}

function getParent(
  byKey: Map<string, CanvasLayoutLayer>,
  layer: CanvasLayoutLayer,
) {
  return (layer.parentKey && byKey.get(layer.parentKey)) || WORLD;
}

function getDescendants(
  byKey: Map<string, CanvasLayoutLayer>,
  key: string,
): CanvasLayoutLayer[] {
  const result: CanvasLayoutLayer[] = [];
  const seen = new Set([key]);
  const visit = (parentKey: string) => {
    for (const layer of byKey.values()) {
      if (layer.parentKey !== parentKey || seen.has(layer.key)) continue;
      seen.add(layer.key);
      result.push(layer);
      visit(layer.key);
    }
  };
  visit(key);
  return result;
}

export function getTopLevelCanvasSelection(
  layers: readonly CanvasLayoutLayer[],
  keys: readonly string[],
) {
  const byKey = new Map(layers.map((layer) => [layer.key, layer]));
  const selected = new Set(keys);
  return keys.filter((key) => {
    const layer = byKey.get(key);
    if (!layer) return false;
    const seen = new Set<string>();
    let parentKey = layer.parentKey;
    while (parentKey && !seen.has(parentKey)) {
      if (selected.has(parentKey)) return false;
      seen.add(parentKey);
      parentKey = byKey.get(parentKey)?.parentKey ?? null;
    }
    return true;
  });
}

function getCorners(layer: CanvasLayoutLayer) {
  const w = layer.width / 2;
  const h = layer.height / 2;
  return [
    { x: -w, y: -h },
    { x: w, y: -h },
    { x: w, y: h },
    { x: -w, y: h },
  ].map((corner) => canvasLocalToWorld(layer, corner));
}

function getBoundsIn(space: CanvasLayoutLayer, layer: CanvasLayoutLayer): Bounds {
  const corners = getCorners(layer).map((corner) =>
    canvasWorldToLocal(space, corner),
  );
  return {
    left: Math.min(...corners.map((corner) => corner.x)),
    right: Math.max(...corners.map((corner) => corner.x)),
    top: Math.min(...corners.map((corner) => corner.y)),
    bottom: Math.max(...corners.map((corner) => corner.y)),
  };
}

function moveWithDescendants(
  byKey: Map<string, CanvasLayoutLayer>,
  layer: CanvasLayoutLayer,
  dx: number,
  dy: number,
) {
  for (const item of [layer, ...getDescendants(byKey, layer.key)]) {
    item.x = round(item.x + dx);
    item.y = round(item.y + dy);
  }
}

export function getCanvasLayerPosition(
  layers: readonly CanvasLayoutLayer[],
  key: string,
): Point {
  const byKey = indexLayers(layers);
  const layer = byKey.get(key);
  if (!layer) return { x: 0, y: 0 };
  const parent = getParent(byKey, layer);
  const bounds = getBoundsIn(parent, layer);
  return {
    x: round(bounds.left + parent.width / 2),
    y: round(bounds.top + parent.height / 2),
  };
}

export function setCanvasLayerPosition(
  layers: readonly CanvasLayoutLayer[],
  keys: readonly string[],
  axis: "x" | "y",
  value: number,
) {
  const byKey = indexLayers(layers);
  for (const key of getTopLevelCanvasSelection(layers, keys)) {
    const layer = byKey.get(key)!;
    const parent = getParent(byKey, layer);
    const bounds = getBoundsIn(parent, layer);
    const current =
      axis === "x" ? bounds.left + parent.width / 2 : bounds.top + parent.height / 2;
    const delta = value - current;
    const target = canvasLocalToWorld(parent, {
      x: axis === "x" ? delta : 0,
      y: axis === "y" ? delta : 0,
    });
    moveWithDescendants(byKey, layer, target.x - parent.x, target.y - parent.y);
  }
  return [...byKey.values()];
}

export function alignCanvasLayers(
  layers: readonly CanvasLayoutLayer[],
  keys: readonly string[],
  alignment: CanvasAlignment,
) {
  const byKey = indexLayers(layers);
  const selected = getTopLevelCanvasSelection(layers, keys).map(
    (key) => byKey.get(key)!,
  );
  if (selected.length === 0) return [...byKey.values()];

  const firstParent = getParent(byKey, selected[0]);
  const space = selected.every((layer) => getParent(byKey, layer) === firstParent)
    ? firstParent
    : WORLD;
  let target: Bounds;
  if (selected.length === 1) {
    if (firstParent === WORLD) return [...byKey.values()];
    target = {
      left: -space.width / 2,
      right: space.width / 2,
      top: -space.height / 2,
      bottom: space.height / 2,
    };
  } else {
    const all = selected.map((layer) => getBoundsIn(space, layer));
    target = {
      left: Math.min(...all.map((b) => b.left)),
      right: Math.max(...all.map((b) => b.right)),
      top: Math.min(...all.map((b) => b.top)),
      bottom: Math.max(...all.map((b) => b.bottom)),
    };
  }

  for (const layer of selected) {
    const b = getBoundsIn(space, layer);
    let dx = 0;
    let dy = 0;
    if (alignment === "left") dx = target.left - b.left;
    if (alignment === "right") dx = target.right - b.right;
    if (alignment === "center") {
      dx = (target.left + target.right) / 2 - (b.left + b.right) / 2;
    }
    if (alignment === "top") dy = target.top - b.top;
    if (alignment === "bottom") dy = target.bottom - b.bottom;
    if (alignment === "middle") {
      dy = (target.top + target.bottom) / 2 - (b.top + b.bottom) / 2;
    }
    const moved = canvasLocalToWorld(space, { x: dx, y: dy });
    moveWithDescendants(byKey, layer, moved.x - space.x, moved.y - space.y);
  }
  return [...byKey.values()];
}

function isMirrored(layer: CanvasLayerTransform) {
  return Boolean(layer.flipX) !== Boolean(layer.flipY);
}

export function getCanvasLayerRotation(
  layers: readonly CanvasLayoutLayer[],
  key: string,
) {
  const byKey = indexLayers(layers);
  const layer = byKey.get(key);
  if (!layer) return 0;
  const parent = getParent(byKey, layer);
  const relative = layer.rotation - parent.rotation;
  return normalizeCanvasRotation(isMirrored(parent) ? -relative : relative);
}

export function setCanvasLayerRotation(
  layers: readonly CanvasLayoutLayer[],
  keys: readonly string[],
  rotation: number,
) {
  const byKey = indexLayers(layers);
  for (const key of getTopLevelCanvasSelection(layers, keys)) {
    const layer = byKey.get(key)!;
    const parent = getParent(byKey, layer);
    const world = normalizeCanvasRotation(
      parent.rotation + (isMirrored(parent) ? -rotation : rotation),
    );
    const delta = world - layer.rotation;
    const center = { x: layer.x, y: layer.y };
    layer.rotation = world;
    for (const child of getDescendants(byKey, key)) {
      const offset = rotateCanvasPoint(
        { x: child.x - center.x, y: child.y - center.y },
        delta,
      );
      child.x = round(center.x + offset.x);
      child.y = round(center.y + offset.y);
      child.rotation = normalizeCanvasRotation(child.rotation + delta);
    }
  }
  return [...byKey.values()];
}

export function rotateCanvasLayersBy(
  layers: readonly CanvasLayoutLayer[],
  keys: readonly string[],
  degrees: number,
) {
  let next = [...layers];
  for (const key of getTopLevelCanvasSelection(layers, keys)) {
    next = setCanvasLayerRotation(
      next,
      [key],
      getCanvasLayerRotation(next, key) + degrees,
    );
  }
  return next;
}

export function flipCanvasLayers(
  layers: readonly CanvasLayoutLayer[],
  keys: readonly string[],
  axis: "x" | "y",
) {
  const byKey = indexLayers(layers);
  for (const key of getTopLevelCanvasSelection(layers, keys)) {
    const layer = byKey.get(key)!;
    const parent = getParent(byKey, layer);
    const center = canvasWorldToLocal(parent, layer);
    for (const item of [layer, ...getDescendants(byKey, key)]) {
      const local = canvasWorldToLocal(parent, item);
      const mirrored = canvasLocalToWorld(parent, {
        x: axis === "x" ? 2 * center.x - local.x : local.x,
        y: axis === "y" ? 2 * center.y - local.y : local.y,
      });
      item.x = round(mirrored.x);
      item.y = round(mirrored.y);
      item.rotation = normalizeCanvasRotation(2 * parent.rotation - item.rotation);
      if (axis === "x") item.flipX = !item.flipX;
      else item.flipY = !item.flipY;
    }
  }
  return [...byKey.values()];
}

function constrainAxis(
  constraint: CanvasConstraint,
  start: number,
  size: number,
  oldParent: number,
  newParent: number,
  resizable: boolean,
) {
  const delta = newParent - oldParent;
  switch (constraint) {
    case "end":
      return { start: start + delta, size };
    case "center":
      return { start: start + delta / 2, size };
    case "stretch":
      return resizable
        ? { start, size: Math.max(1, size + delta) }
        : { start: start + delta / 2, size };
    case "scale": {
      const ratio = oldParent > 0 ? newParent / oldParent : 1;
      return resizable
        ? { start: start * ratio, size: Math.max(1, size * ratio) }
        : { start: (start + size / 2) * ratio - size / 2, size };
    }
    default:
      return { start, size };
  }
}

export function resizeCanvasFrame(
  layers: readonly CanvasLayoutLayer[],
  key: string,
  next: { x: number; y: number; width: number; height: number },
) {
  const byKey = indexLayers(layers);
  const apply = (frameKey: string, bounds: typeof next) => {
    const frame = byKey.get(frameKey);
    if (!frame) return;
    const previous = { ...frame };
    Object.assign(frame, bounds);
    for (const child of byKey.values()) {
      if (child.parentKey !== frameKey || child.inFlow) continue;
      const b = getBoundsIn(previous, child);
      const width = b.right - b.left;
      const height = b.bottom - b.top;
      const relative = normalizeCanvasRotation(child.rotation - previous.rotation);
      const quarter = Math.abs(relative) === 90;
      const aligned = relative === 0 || relative === 180 || quarter;
      const resizable = child.resizable && aligned;
      const horizontal = constrainAxis(
        child.constraintX,
        b.left + previous.width / 2,
        width,
        previous.width,
        frame.width,
        resizable,
      );
      const vertical = constrainAxis(
        child.constraintY,
        b.top + previous.height / 2,
        height,
        previous.height,
        frame.height,
        resizable,
      );
      const center = canvasLocalToWorld(frame, {
        x: horizontal.start + horizontal.size / 2 - frame.width / 2,
        y: vertical.start + vertical.size / 2 - frame.height / 2,
      });
      const nextWidth = round(quarter ? vertical.size : horizontal.size);
      const nextHeight = round(quarter ? horizontal.size : vertical.size);
      const resized =
        resizable &&
        (Math.abs(nextWidth - child.width) > 0.001 ||
          Math.abs(nextHeight - child.height) > 0.001);
      if (resized && child.isFrame) {
        apply(child.key, {
          x: round(center.x),
          y: round(center.y),
          width: nextWidth,
          height: nextHeight,
        });
        continue;
      }
      moveWithDescendants(byKey, child, center.x - child.x, center.y - child.y);
      if (resized) {
        child.width = nextWidth;
        child.height = nextHeight;
      }
    }
  };
  apply(key, next);
  return [...byKey.values()];
}

export function updateCanvasLayerConstraints(
  layers: readonly CanvasLayoutLayer[],
  keys: readonly string[],
  update: Pick<CanvasLayerTransform, "constraintX" | "constraintY">,
) {
  const selected = new Set(keys);
  return layers.map((layer) =>
    selected.has(layer.key) && layer.parentKey && !layer.inFlow
      ? { ...layer, ...update }
      : layer,
  );
}

type ClipFrame = CanvasLayerTransform &
  Point & { width: number; height: number };

function clipPolygon(subject: Point[], clip: Point[]) {
  let area = 0;
  clip.forEach((point, index) => {
    const next = clip[(index + 1) % clip.length];
    area += point.x * next.y - next.x * point.y;
  });
  const sign = area < 0 ? -1 : 1;
  let output = subject;
  for (let index = 0; index < clip.length && output.length > 0; index += 1) {
    const a = clip[index];
    const b = clip[(index + 1) % clip.length];
    const side = (p: Point) =>
      sign * ((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x));
    const input = output;
    output = [];
    input.forEach((current, i) => {
      const previous = input[(i + input.length - 1) % input.length];
      const currentSide = side(current);
      const previousSide = side(previous);
      if ((currentSide >= 0) !== (previousSide >= 0)) {
        const t = previousSide / (previousSide - currentSide);
        output.push({
          x: previous.x + (current.x - previous.x) * t,
          y: previous.y + (current.y - previous.y) * t,
        });
      }
      if (currentSide >= 0) output.push(current);
    });
  }
  return output;
}

// Clips a layer to its ancestor frames in the layer's own local space.
export function getCanvasLayerClipPath(
  layer: CanvasLayerTransform & Point,
  ancestors: readonly ClipFrame[],
  size?: { width: number; height: number },
) {
  let polygon: Point[] | null = size
    ? [
        { x: -size.width / 2, y: -size.height / 2 },
        { x: size.width / 2, y: -size.height / 2 },
        { x: size.width / 2, y: size.height / 2 },
        { x: -size.width / 2, y: size.height / 2 },
      ]
    : null;
  for (const frame of ancestors) {
    const w = frame.width / 2;
    const h = frame.height / 2;
    const corners = [
      { x: -w, y: -h },
      { x: w, y: -h },
      { x: w, y: h },
      { x: -w, y: h },
    ].map((corner) =>
      canvasWorldToLocal(layer, canvasLocalToWorld(frame, corner)),
    );
    polygon = polygon ? clipPolygon(polygon, corners) : corners;
  }
  if (!polygon) return undefined;
  if (polygon.length < 3) return "inset(50%)";
  const offset = (value: number) => {
    const rounded = round(value);
    return `calc(50% ${rounded < 0 ? "-" : "+"} ${Math.abs(rounded)}px)`;
  };
  return `polygon(${polygon.map((p) => `${offset(p.x)} ${offset(p.y)}`).join(", ")})`;
}
