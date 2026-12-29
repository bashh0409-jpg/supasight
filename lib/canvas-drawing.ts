import type { CanvasTextRun, CanvasTextTypography } from "./canvas-text";

function normalizeCanvasColor(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const color = value.trim();
  return /^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.test(color) ||
    /^rgba?\(\s*[\d.]+%?\s*,\s*[\d.]+%?\s*,\s*[\d.]+%?\s*(?:,\s*[\d.]+%?\s*)?\)$/i.test(color)
    ? color
    : null;
}

export type CanvasPoint = { x: number; y: number };

export type CanvasDrawingMode = "Brush" | "Pen";
export type CanvasDrawingPath = "open" | "closed" | "curve";

export type CanvasDrawingShape = {
  id: number;
  kind: "Drawing";
  x: number;
  y: number;
  width: number;
  height: number;
  // Flattened x, y pairs between 0 and 1 inside the drawing's box.
  points: number[];
  // Pen drawings join their points with straight lines.
  path?: CanvasDrawingPath;
  color: string;
  // Fill of a closed pen shape when it differs from the stroke color.
  fill?: string;
  noFill?: boolean;
  noStroke?: boolean;
  strokeWidth: number;
  aspectLocked?: boolean;
};

export type CanvasNoteShape = {
  id: number;
  kind: "Note";
  x: number;
  y: number;
  width: number;
  height: number;
  text: string;
  fill: string;
  typography?: Partial<CanvasTextTypography>;
  runs?: CanvasTextRun[];
  aspectLocked?: boolean;
};

export const DEFAULT_CANVAS_DRAWING_COLOR = "#ef4444";
export const DEFAULT_CANVAS_DRAWING_WIDTH = 4;
export const MAX_CANVAS_DRAWING_POINTS = 2000;

export const DEFAULT_CANVAS_NOTE_SIZE = 200;
export const DEFAULT_CANVAS_NOTE_FILL = "#fde68a";
export const MAX_CANVAS_NOTE_LENGTH = 4500;
export const CANVAS_NOTE_PADDING = 4;
export const CANVAS_NOTE_TEXT_COLOR = "#18181b";

const round = (value: number, digits = 2) => {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
};

function distanceToSegment(point: CanvasPoint, a: CanvasPoint, b: CanvasPoint) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length = dx * dx + dy * dy;
  const t = length === 0 ? 0 : Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / length));
  return Math.hypot(point.x - (a.x + t * dx), point.y - (a.y + t * dy));
}

export function simplifyCanvasPoints(points: readonly CanvasPoint[], tolerance: number): CanvasPoint[] {
  if (points.length <= 2) return [...points];
  const keep = new Uint8Array(points.length);
  keep[0] = 1;
  keep[points.length - 1] = 1;
  const stack: [number, number][] = [[0, points.length - 1]];
  while (stack.length > 0) {
    const [start, end] = stack.pop()!;
    let farthest = -1;
    let max = tolerance;
    for (let index = start + 1; index < end; index++) {
      const distance = distanceToSegment(points[index], points[start], points[end]);
      if (distance > max) {
        max = distance;
        farthest = index;
      }
    }
    if (farthest >= 0) {
      keep[farthest] = 1;
      stack.push([start, farthest], [farthest, end]);
    }
  }
  return points.filter((_, index) => keep[index]);
}

export function createCanvasDrawing(
  id: number,
  input: readonly CanvasPoint[],
  color: string,
  strokeWidth: number,
  tolerance = 0.5,
): CanvasDrawingShape | null {
  if (input.length === 0) return null;
  let points = simplifyCanvasPoints(input, tolerance);
  while (points.length > MAX_CANVAS_DRAWING_POINTS) {
    tolerance *= 2;
    points = simplifyCanvasPoints(input, tolerance);
  }
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  const pad = strokeWidth / 2;
  const left = Math.min(...xs) - pad;
  const top = Math.min(...ys) - pad;
  const width = Math.max(1, Math.max(...xs) + pad - left);
  const height = Math.max(1, Math.max(...ys) + pad - top);
  return {
    id,
    kind: "Drawing",
    x: round(left + width / 2),
    y: round(top + height / 2),
    width: round(width),
    height: round(height),
    points: points.flatMap((point) => [round((point.x - left) / width, 4), round((point.y - top) / height, 4)]),
    color,
    strokeWidth,
  };
}

export function getCanvasDrawingPath(points: readonly CanvasPoint[]) {
  if (points.length === 0) return "";
  const at = (point: CanvasPoint) => `${round(point.x)} ${round(point.y)}`;
  if (points.length === 1) return `M${at(points[0])}L${at(points[0])}`;
  let d = `M${at(points[0])}`;
  for (let index = 1; index < points.length - 1; index++) {
    const current = points[index];
    const next = points[index + 1];
    d += `Q${at(current)} ${at({ x: (current.x + next.x) / 2, y: (current.y + next.y) / 2 })}`;
  }
  return `${d}L${at(points[points.length - 1])}`;
}

export function getCanvasPenPath(points: readonly CanvasPoint[], closed = false) {
  if (points.length === 0) return "";
  const at = (point: CanvasPoint) => `${round(point.x)} ${round(point.y)}`;
  if (points.length === 1) return `M${at(points[0])}L${at(points[0])}`;
  return `${points.map((point, index) => `${index === 0 ? "M" : "L"}${at(point)}`).join("")}${closed ? "Z" : ""}`;
}

export function snapCanvasPenPoint(from: CanvasPoint, to: CanvasPoint): CanvasPoint {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  const angle = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
  return { x: from.x + Math.cos(angle) * length, y: from.y + Math.sin(angle) * length };
}

export function createCanvasPenDrawing(
  id: number,
  points: readonly CanvasPoint[],
  color: string,
  strokeWidth: number,
  closed: boolean,
): CanvasDrawingShape | null {
  if (points.length < (closed ? 3 : 2)) return null;
  const drawing = createCanvasDrawing(id, points.slice(0, MAX_CANVAS_DRAWING_POINTS), color, strokeWidth, 0);
  return drawing ? { ...drawing, path: closed ? "closed" : "open" } : null;
}

export function createCanvasCurveDrawing(
  id: number,
  points: readonly CanvasPoint[],
  color: string,
  strokeWidth: number,
): CanvasDrawingShape | null {
  if (points.length < 2) return null;
  const drawing = createCanvasDrawing(id, points.slice(0, MAX_CANVAS_DRAWING_POINTS), color, strokeWidth, 0);
  return drawing ? { ...drawing, path: "curve" } : null;
}

export function getCanvasDrawingFill(shape: CanvasDrawingShape) {
  return shape.path === "closed" && !shape.noFill ? (shape.fill ?? shape.color) : undefined;
}

export function getCanvasDrawingPoints(shape: CanvasDrawingShape): CanvasPoint[] {
  const points: CanvasPoint[] = [];
  for (let index = 0; index + 1 < shape.points.length; index += 2) {
    points.push({ x: shape.points[index] * shape.width, y: shape.points[index + 1] * shape.height });
  }
  return points;
}

const MAX_BRUSH_HANDLES = 8;

// Pen drawings expose every corner; brush strokes expose a few control points.
export function getCanvasDrawingHandles(shape: CanvasDrawingShape): number[] {
  const points = getCanvasDrawingPoints(shape);
  if (shape.path || points.length <= 2) return points.map((_, index) => index);
  let tolerance = Math.max(shape.width, shape.height) * 0.04;
  let kept = simplifyCanvasPoints(points, tolerance);
  while (kept.length > MAX_BRUSH_HANDLES) {
    tolerance *= 1.5;
    kept = simplifyCanvasPoints(points, tolerance);
  }
  const handles: number[] = [];
  let cursor = 0;
  for (const point of kept) {
    while (points[cursor] !== point) cursor += 1;
    handles.push(cursor);
  }
  return handles;
}

export function moveCanvasDrawingPoint(
  shape: CanvasDrawingShape,
  handles: readonly number[],
  index: number,
  delta: CanvasPoint,
) {
  const points = getCanvasDrawingPoints(shape);
  const position = handles.indexOf(index);
  const previous = handles[position - 1];
  const next = handles[position + 1];
  const moved = points.map((point, current) => {
    let weight = current === index ? 1 : 0;
    if (!shape.path && current !== index) {
      const from = current < index ? previous : next;
      if (from !== undefined && (current - from) * (index - from) > 0 && Math.abs(current - index) < Math.abs(from - index)) {
        const t = 1 - Math.abs(current - index) / Math.abs(from - index);
        weight = t * t * (3 - 2 * t);
      }
    }
    return weight === 0 ? point : { x: point.x + delta.x * weight, y: point.y + delta.y * weight };
  });
  const pad = shape.strokeWidth / 2;
  const left = Math.min(...moved.map((point) => point.x)) - pad;
  const top = Math.min(...moved.map((point) => point.y)) - pad;
  const width = Math.max(1, Math.max(...moved.map((point) => point.x)) + pad - left);
  const height = Math.max(1, Math.max(...moved.map((point) => point.y)) + pad - top);
  return {
    offset: { x: left + width / 2 - shape.width / 2, y: top + height / 2 - shape.height / 2 },
    width: round(width),
    height: round(height),
    points: moved.flatMap((point) => [round((point.x - left) / width, 4), round((point.y - top) / height, 4)]),
  };
}

export function getCanvasDrawingShapePath(shape: CanvasDrawingShape) {
  const points = getCanvasDrawingPoints(shape);
  if (shape.path === "curve") return getCanvasDrawingPath(points);
  if (shape.path) return getCanvasPenPath(points, shape.path === "closed");
  return getCanvasDrawingPath(points);
}

const isSize = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 1;

export function normalizeCanvasDrawing(value: Record<string, unknown>): CanvasDrawingShape | null {
  if (!isSize(value.width) || !isSize(value.height) || !Array.isArray(value.points)) return null;
  const points = value.points.slice(0, MAX_CANVAS_DRAWING_POINTS * 2);
  if (
    points.length < 2 ||
    points.length % 2 !== 0 ||
    !points.every((point) => typeof point === "number" && Number.isFinite(point))
  ) {
    return null;
  }
  return {
    id: value.id as number,
    kind: "Drawing",
    x: value.x as number,
    y: value.y as number,
    width: value.width,
    height: value.height,
    points: points.map((point: number) => Math.min(1, Math.max(0, point))),
    ...(value.path === "open" || value.path === "closed" || value.path === "curve" ? { path: value.path } : {}),
    color: normalizeCanvasColor(value.color) ?? DEFAULT_CANVAS_DRAWING_COLOR,
    ...(value.path === "closed" && value.noFill === true ? { noFill: true } : {}),
    ...(value.noStroke === true ? { noStroke: true } : {}),
    ...(value.path === "closed" && normalizeCanvasColor(value.fill)
      ? { fill: normalizeCanvasColor(value.fill)! }
      : {}),
    strokeWidth:
      typeof value.strokeWidth === "number" && Number.isFinite(value.strokeWidth)
        ? Math.min(200, Math.max(0.5, value.strokeWidth))
        : DEFAULT_CANVAS_DRAWING_WIDTH,
    ...(value.aspectLocked === true ? { aspectLocked: true } : {}),
  };
}

export function normalizeCanvasNote(value: Record<string, unknown>): CanvasNoteShape {
  return {
    id: value.id as number,
    kind: "Note",
    x: value.x as number,
    y: value.y as number,
    width: isSize(value.width) ? value.width : DEFAULT_CANVAS_NOTE_SIZE,
    height: isSize(value.height) ? value.height : DEFAULT_CANVAS_NOTE_SIZE,
    text: typeof value.text === "string" ? value.text.slice(0, MAX_CANVAS_NOTE_LENGTH) : "",
    fill: normalizeCanvasColor(value.fill) ?? DEFAULT_CANVAS_NOTE_FILL,
    ...(value.aspectLocked === true ? { aspectLocked: true } : {}),
  };
}

export function getCanvasNoteTitle(text: string) {
  const line = text.trim().split("\n")[0]?.trim() ?? "";
  if (!line) return "Note";
  return line.length > 40 ? `${line.slice(0, 40)}…` : line;
}
