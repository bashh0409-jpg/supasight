import type { AgentAutoLayout, AgentCanvasChange, AgentCanvasContext, AgentTypography } from "@/lib/ai/types";
import {
  DEFAULT_CANVAS_SHAPE_FILL,
  EMPTY_CANVAS_CROP,
  updateCanvasAppearance,
  withCanvasAppearance,
  type CanvasAppearanceUpdate,
  type CanvasGrade,
} from "@/lib/canvas-appearance";
import {
  createCanvasCurveDrawing,
  createCanvasPenDrawing,
  DEFAULT_CANVAS_DRAWING_WIDTH,
} from "@/lib/canvas-drawing";
import { parseAgentTypography } from "@/lib/ai/validation";
import {
  CANVAS_PADDING_SIDES,
  DEFAULT_CANVAS_AUTO_LAYOUT,
  inferCanvasAutoLayoutDirection,
  normalizeCanvasAutoLayout,
  withCanvasAutoLayoutItem,
  type CanvasAutoLayout,
  type CanvasAutoLayoutItem,
} from "@/lib/canvas-auto-layout";
import { canvasLocalToWorld } from "@/lib/canvas-layout";
import {
  getCanvasAutoLayoutSlots,
  getCanvasItemsByKey,
  type CanvasFrameShape,
} from "./canvas-auto-layout-engine";
import { groupCanvasItems } from "./canvas-group";
import {
  getCanvasFrameParentMap,
  isCanvasBasicShape,
  reparentCanvasItems,
  DEFAULT_CANVAS_SHAPE_SIZE,
  type CanvasImage,
  type CanvasShape,
  type CanvasSnapshot,
} from "./canvas-model";
import {
  applyCanvasTextTypographyUpdate,
  DEFAULT_CANVAS_TEXT_FONT_SIZE,
  DEFAULT_CANVAS_TEXT_HEIGHT,
  DEFAULT_CANVAS_TEXT_WIDTH,
  getCanvasTextLetterSpacingPx,
  getCanvasTextLineHeightPx,
  getCanvasTextTypography,
  MAX_CANVAS_TEXT_SIZE,
  MIN_CANVAS_TEXT_HEIGHT,
  MIN_CANVAS_TEXT_WIDTH,
  withCanvasTextRuns,
  type CanvasTextDecorations,
  type CanvasTextShape,
  type CanvasTextTypographyUpdate,
} from "./canvas-text";
import {
  isCanvasTextAutoHeight,
  loadCanvasTextFonts,
  measureCanvasTextHeight,
  measureCanvasTextWidth,
} from "./canvas-text-layout";

const round = (value: number) => Math.round(value * 1000) / 1000;

export function toAgentTypography(shape: CanvasTextShape): AgentTypography {
  const t = getCanvasTextTypography(shape);
  const candidate: AgentTypography = {
    fontFamily: t.fontFamily,
    fontWeight: t.fontWeight,
    fontSize: t.fontSize,
    textAlign: t.textAlign,
    verticalAlign: t.verticalAlign,
    textCase: t.textCase,
    lineHeight: round(getCanvasTextLineHeightPx(t) / t.fontSize),
    letterSpacing: round(getCanvasTextLetterSpacingPx(t) / t.fontSize),
    decoration: t.decoration,
    ...(t.color ? { color: t.color } : {}),
  };
  const result: AgentTypography = {};
  for (const [key, value] of Object.entries(candidate)) {
    const parsed = parseAgentTypography({ [key]: value });
    if (parsed) Object.assign(result, parsed);
  }
  return result;
}

export function toAgentAutoLayout(layout: CanvasAutoLayout): AgentAutoLayout {
  return { ...layout };
}

function fromAgentTypography(value: AgentTypography): CanvasTextTypographyUpdate {
  const { decoration, ...rest } = value;
  return {
    ...rest,
    ...(value.fontSize !== undefined ? { sizeUnit: "px" as const } : {}),
    ...(value.lineHeight !== undefined ? { lineHeightUnit: "em" as const } : {}),
    ...(value.letterSpacing !== undefined ? { letterSpacingUnit: "em" as const } : {}),
    ...(decoration !== undefined ? { decoration: decoration as CanvasTextDecorations } : {}),
  };
}

function editText(shape: CanvasTextShape, change: AgentCanvasChange): CanvasTextShape {
  const current = getCanvasTextTypography(shape);
  const text = change.text ?? shape.text;
  const runs = change.text !== undefined && change.text !== shape.text ? [] : (shape.runs ?? []);
  const next = change.typography
    ? applyCanvasTextTypographyUpdate(current, text.length, runs, fromAgentTypography(change.typography))
    : { typography: current, runs };
  loadCanvasTextFonts(next.typography, text.length, next.runs);
  const autoHeight =
    change.height !== undefined
      ? false
      : current.sizeUnit === "fit"
        ? (shape.autoHeight ?? true)
        : isCanvasTextAutoHeight(shape);
  const updated = withCanvasTextRuns(
    {
      ...shape,
      ...next.typography,
      text,
      autoHeight,
      width: change.width !== undefined ? Math.min(MAX_CANVAS_TEXT_SIZE, Math.max(MIN_CANVAS_TEXT_WIDTH, change.width)) : shape.width,
      height: change.height !== undefined ? Math.min(MAX_CANVAS_TEXT_SIZE, Math.max(MIN_CANVAS_TEXT_HEIGHT, change.height)) : shape.height,
    },
    next.runs,
  );
  if (autoHeight && next.typography.sizeUnit !== "fit") {
    // Text that hugged its content keeps hugging it after a style change.
    if (!change.create && change.width === undefined) {
      const before = measureCanvasTextWidth(shape);
      if (shape.width >= before - 1 && shape.width - before <= 8) {
        updated.width = Math.min(MAX_CANVAS_TEXT_SIZE, measureCanvasTextWidth(updated) + 2);
      }
    }
    updated.height = measureCanvasTextHeight(updated);
  }
  return updated;
}

function mergeAutoLayout(base: CanvasAutoLayout, update: AgentAutoLayout) {
  const { padding, ...rest } = update;
  const sides = padding === undefined ? {} : Object.fromEntries(CANVAS_PADDING_SIDES.map((side) => [side, padding]));
  return normalizeCanvasAutoLayout({ ...base, ...sides, ...rest });
}

function withSizing<T extends CanvasAutoLayoutItem>(item: T, change: AgentCanvasChange, isFrame: boolean): T {
  if (!change.sizingX && !change.sizingY) return item;
  return withCanvasAutoLayoutItem(
    item,
    { ...item, sizingX: change.sizingX ?? item.sizingX, sizingY: change.sizingY ?? item.sizingY },
    isFrame,
  );
}

export function applyCanvasAgentEdits(
  snapshot: CanvasSnapshot,
  changes: AgentCanvasChange[],
  context: AgentCanvasContext,
  allocateId: () => number,
) {
  let shapes = snapshot.shapes;
  let images = snapshot.images;
  const itemOrder = [...snapshot.itemOrder];
  const keys = new Map<string, string>();
  const replace = (key: string, next: CanvasShape | CanvasImage) => {
    if ("kind" in next) shapes = shapes.map((shape) => (`shape:${shape.id}` === key ? next : shape));
    else images = images.map((image) => (`image:${image.id}` === key ? next : image));
  };

  // Parents are created before their children.
  const created = changes.filter((change) => change.create);
  const pending = [...created];
  const ordered: AgentCanvasChange[] = [];
  const ready = new Set<string>();
  while (pending.length > 0) {
    const index = pending.findIndex(
      (change) => !change.parentKey || !created.some((other) => other.targetKey === change.parentKey) || ready.has(change.parentKey),
    );
    if (index < 0) break;
    const [change] = pending.splice(index, 1);
    ready.add(change.targetKey);
    ordered.push(change);
  }

  let nextLeft = context.items.length > 0 ? Math.max(...context.items.map((item) => item.x + item.width / 2)) + 40 : 0;
  const anchorY = context.items.length > 0 ? context.items[0].y : 0;
  const selectedFrameKey = context.scope === "selection" && context.items[0]?.kind === "frame" ? context.selectedKey : null;

  for (const change of ordered) {
    const id = allocateId();
    const key = `shape:${id}`;
    keys.set(change.targetKey, key);
    const parentKey = change.parentKey
      ? (keys.get(change.parentKey) ?? change.parentKey)
      : change.x === undefined && change.y === undefined
        ? selectedFrameKey
        : null;
    const parent = parentKey
      ? shapes.find((shape): shape is CanvasFrameShape => shape.kind === "Frame" && `shape:${shape.id}` === parentKey)
      : undefined;
    const parentChange = parent
      ? changes.find((other) => (keys.get(other.targetKey) ?? other.targetKey) === parentKey)
      : undefined;
    const parentLayout = parentChange?.autoLayout === null
      ? undefined
      : parentChange?.autoLayout
        ? mergeAutoLayout(parent?.autoLayout ?? DEFAULT_CANVAS_AUTO_LAYOUT, parentChange.autoLayout)
        : parent?.autoLayout;
    const innerWidth = parent
      ? Math.max(MIN_CANVAS_TEXT_WIDTH, parent.width - (parentLayout ? parentLayout.paddingLeft + parentLayout.paddingRight : 40))
      : 480;

    let shape: CanvasShape;
    if (change.create === "text") {
      const base: CanvasTextShape = {
        id,
        kind: "Text",
        x: 0,
        y: 0,
        text: change.text ?? "",
        width: DEFAULT_CANVAS_TEXT_WIDTH,
        height: DEFAULT_CANVAS_TEXT_HEIGHT,
        fontSize: DEFAULT_CANVAS_TEXT_FONT_SIZE,
        autoHeight: true,
        ...(parent && !change.typography?.color && isLight(parent.fill ?? "#ffffff") ? { color: "#111111" } : {}),
      };
      let text = editText(base, change);
      if (change.width === undefined) {
        text = { ...text, width: Math.min(innerWidth, MAX_CANVAS_TEXT_SIZE, measureCanvasTextWidth(text) + 2) };
        if (text.autoHeight) text.height = measureCanvasTextHeight(text);
      }
      shape = text;
    } else if (change.create === "shape") {
      const kind = change.shape ?? "Square";
      shape = {
        id,
        kind,
        x: 0,
        y: 0,
        width: change.width ?? (kind === "Line" ? 160 : DEFAULT_CANVAS_SHAPE_SIZE),
        height: change.height ?? (kind === "Line" ? 16 : DEFAULT_CANVAS_SHAPE_SIZE),
        fill: change.fill ?? DEFAULT_CANVAS_SHAPE_FILL,
      };
    } else if (change.create === "drawing") {
      const points = (change.points ?? []).map(([x, y]) => ({ x, y }));
      const closed = change.path === "closed" || (change.fill !== undefined && change.path !== "open" && change.path !== "curve");
      const drawing = closed
        ? createCanvasPenDrawing(
            id,
            points,
            change.color ?? "#111111",
            change.strokeWidth ?? DEFAULT_CANVAS_DRAWING_WIDTH,
            true,
          )
        : createCanvasCurveDrawing(
            id,
            points,
            change.color ?? "#111111",
            change.strokeWidth ?? DEFAULT_CANVAS_DRAWING_WIDTH,
          );
      if (!drawing) throw new Error("The agent proposed an invalid drawing.");
      shape = {
        ...drawing,
        ...(closed && change.fill ? { fill: change.fill } : {}),
        ...(closed && change.noFill ? { noFill: true } : {}),
      };
    } else {
      shape = {
        id,
        kind: "Frame",
        name: change.name ?? "Frame",
        x: 0,
        y: 0,
        width: change.width ?? (parent ? innerWidth : 400),
        height: change.height ?? 300,
        fill: change.fill ?? "#ffffff",
        children: [],
      };
    }
    const size = shape as CanvasTextShape | CanvasFrameShape;
    if (change.create === "drawing") {
      nextLeft = Math.max(nextLeft, shape.x + ("width" in shape ? shape.width : 0) / 2 + 40);
    } else if (parent) {
      const siblings = (parent.children ?? []).length;
      const offset = parentLayout ? { x: 0, y: 0 } : { x: 0, y: Math.min(parent.height / 3, siblings * 24) };
      const center = canvasLocalToWorld(parent, offset);
      shape = { ...shape, x: change.x ?? center.x, y: change.y ?? center.y };
    } else {
      const x = change.x ?? nextLeft + size.width / 2;
      shape = { ...shape, x, y: change.y ?? anchorY };
      nextLeft = Math.max(nextLeft, x + size.width / 2 + 40);
    }
    shapes = [...shapes, shape];
    if (parent) shapes = reparentCanvasItems(shapes, parent.id, [key]);
    itemOrder.push(key);
  }

  const createdKeys = new Set(keys.values());
  for (const change of changes) {
    const key = keys.get(change.targetKey) ?? change.targetKey;
    const items = getCanvasItemsByKey(shapes, images);
    const item = items.get(key);
    if (!item) continue;
    const parents = getCanvasFrameParentMap(shapes);

    if ("kind" in item && item.kind === "Text") {
      let next: CanvasShape = item;
      if (!change.create && (change.text !== undefined || change.typography || change.width !== undefined || change.height !== undefined)) {
        next = editText(item, change);
      }
      next = withSizing(next, change, false);
      if (change.sizingY && next.kind === "Text") next = { ...next, autoHeight: change.sizingY === "hug" };
      replace(key, next);
      continue;
    }

    if ("kind" in item && item.kind === "Frame") {
      let frame: CanvasFrameShape = item;
      if (change.autoLayout === null && frame.autoLayout) {
        const children = new Set((frame.children ?? []).filter((child) => parents.get(child) === key));
        const clear = <T extends CanvasAutoLayoutItem>(target: T, isRoot: boolean): T => {
          const next = { ...target };
          if (isRoot) delete next.autoLayout;
          for (const field of ["sizingX", "sizingY"] as const) {
            if (isRoot ? next[field] === "hug" : next[field] === "fill") delete next[field];
          }
          if (!isRoot) delete next.ignoreAutoLayout;
          return next;
        };
        shapes = shapes.map((shape) => {
          if (!children.has(`shape:${shape.id}`)) return shape;
          const next = clear(shape, false);
          if (next.kind === "Text") {
            delete next.sizingX;
            delete next.sizingY;
          }
          return next;
        });
        images = images.map((image) => (children.has(`image:${image.id}`) ? clear(image, false) : image));
        frame = clear(frame, true);
      } else if (change.autoLayout) {
        if (frame.autoLayout) {
          frame = { ...frame, autoLayout: mergeAutoLayout(frame.autoLayout, change.autoLayout) };
        } else {
          const children = (frame.children ?? []).filter((child) => parents.get(child) === key && items.has(child));
          const existing = children.filter((child) => !createdKeys.has(child));
          const added = children.filter((child) => createdKeys.has(child));
          const slots = getCanvasAutoLayoutSlots(frame, items, existing);
          const direction = change.autoLayout.direction ?? (slots.length > 1 ? inferCanvasAutoLayoutDirection(slots) : "vertical");
          const sorted = [...slots]
            .sort((a, b) => (direction === "horizontal" ? a.x - b.x : a.y - b.y))
            .map((slot) => slot.key);
          const others = (frame.children ?? []).filter((child) => !children.includes(child));
          frame = {
            ...frame,
            children: [...sorted, ...added, ...others],
            autoLayout: mergeAutoLayout({ ...DEFAULT_CANVAS_AUTO_LAYOUT, direction }, change.autoLayout),
          };
        }
      }
      if (change.create && frame.autoLayout) {
        if (change.width === undefined && !change.sizingX) frame = { ...frame, sizingX: "hug" };
        if (change.height === undefined && !change.sizingY) frame = { ...frame, sizingY: "hug" };
      }
      replace(key, withSizing(frame, change, true));
      continue;
    }

    if (change.sizingX || change.sizingY) replace(key, withSizing(item, change, false));
    if (!("kind" in item) && (change.crop !== undefined || change.grade !== undefined || change.video !== undefined)) {
      const current = getCanvasItemsByKey(shapes, images).get(key);
      if (current && !("kind" in current)) replace(key, applyAgentMedia(current, change, context));
    }
  }

  const grouped = groupLooseAgentDrawing(shapes, images, itemOrder, changes, keys, allocateId);
  return grouped ?? { shapes, images, itemOrder };
}

function isAgentDrawingPart(shape: CanvasShape) {
  return shape.kind === "Drawing" || isCanvasBasicShape(shape);
}

function agentDrawingGroupName(changes: AgentCanvasChange[], frameName?: string) {
  if (frameName && frameName !== "Frame" && frameName !== "Group") return frameName;
  return (
    changes.find((change) => (change.create === "drawing" || change.create === "shape") && change.name)?.name ??
    changes.find((change) => change.create === "frame" && change.name && change.name !== "Frame")?.name ??
    "Drawing"
  );
}

function fitIllustrationFrame(frame: CanvasFrameShape, shapes: CanvasShape[], fill?: string): CanvasFrameShape {
  const children = (frame.children ?? []).flatMap((key) => {
    const child = shapes.find((shape) => `shape:${shape.id}` === key);
    return child && "width" in child && "height" in child ? [child] : [];
  });
  if (children.length === 0) return fill ? { ...frame, fill } : frame;
  const left = Math.min(...children.map((child) => child.x - child.width / 2));
  const right = Math.max(...children.map((child) => child.x + child.width / 2));
  const top = Math.min(...children.map((child) => child.y - child.height / 2));
  const bottom = Math.max(...children.map((child) => child.y + child.height / 2));
  return {
    ...frame,
    x: (left + right) / 2,
    y: (top + bottom) / 2,
    width: Math.max(1, right - left),
    height: Math.max(1, bottom - top),
    ...(fill ? { fill } : {}),
  };
}

function isAgentIllustrationFrame(shape: CanvasShape, shapes: CanvasShape[]) {
  if (shape.kind !== "Frame" || shape.autoLayout) return false;
  return (shape.children ?? []).every((child) => {
    const childShape = shapes.find((candidate) => `shape:${candidate.id}` === child);
    return childShape ? isAgentDrawingPart(childShape) : false;
  });
}

function nameIllustrationFrame(
  frame: CanvasFrameShape,
  shapes: CanvasShape[],
  changes: AgentCanvasChange[],
  keys: Map<string, string>,
): CanvasFrameShape {
  const change = changes.find((candidate) => keys.get(candidate.targetKey) === `shape:${frame.id}`);
  const named = frame.name === "Frame" || frame.name === "Group" ? agentDrawingGroupName(changes, frame.name) : frame.name;
  return fitIllustrationFrame(
    { ...frame, name: named },
    shapes,
    change?.fill ? undefined : "rgba(255, 255, 255, 0)",
  );
}

function dropEmptyCreatedFrames(
  shapes: CanvasShape[],
  itemOrder: string[],
  createdKeys: Set<string>,
) {
  const emptyWrappers = new Set(
    shapes
      .filter((shape) => shape.kind === "Frame" && createdKeys.has(`shape:${shape.id}`) && (shape.children ?? []).length === 0)
      .map((shape) => `shape:${shape.id}`),
  );
  return {
    shapes: shapes.filter((shape) => !emptyWrappers.has(`shape:${shape.id}`)),
    itemOrder: itemOrder.filter((key) => !emptyWrappers.has(key)),
  };
}

function groupLooseAgentDrawing(
  shapes: CanvasShape[],
  images: CanvasImage[],
  itemOrder: string[],
  changes: AgentCanvasChange[],
  keys: Map<string, string>,
  allocateId: () => number,
) {
  const createdKeys = new Set(keys.values());
  let nextShapes = shapes.map((shape) => {
    const key = `shape:${shape.id}`;
    if (shape.kind !== "Frame" || !createdKeys.has(key) || !isAgentIllustrationFrame(shape, shapes)) return shape;
    const parts = (shape.children ?? []).filter((child) => {
      const childShape = shapes.find((candidate) => `shape:${candidate.id}` === child);
      return childShape ? isAgentDrawingPart(childShape) : false;
    });
    if (parts.length < 2) return shape;
    return nameIllustrationFrame(shape, shapes, changes, keys);
  });

  const parents = getCanvasFrameParentMap(nextShapes);
  const looseParts = nextShapes
    .filter((shape) => createdKeys.has(`shape:${shape.id}`) && isAgentDrawingPart(shape) && !parents.has(`shape:${shape.id}`))
    .map((shape) => `shape:${shape.id}`);
  if (looseParts.length === 0) return { shapes: nextShapes, images, itemOrder };

  const illustrationFrames = nextShapes.filter(
    (shape): shape is CanvasFrameShape =>
      shape.kind === "Frame" && createdKeys.has(`shape:${shape.id}`) && isAgentIllustrationFrame(shape, nextShapes),
  );
  const populatedFrames = illustrationFrames.filter((frame) => (frame.children ?? []).length > 0);
  const targetFrames = populatedFrames.length > 0 ? populatedFrames : illustrationFrames;
  if (targetFrames.length === 1) {
    const frame = targetFrames[0];
    nextShapes = reparentCanvasItems(nextShapes, frame.id, looseParts);
    const groupedFrame = nextShapes.find((shape): shape is CanvasFrameShape => shape.kind === "Frame" && shape.id === frame.id);
    if (groupedFrame && (groupedFrame.children ?? []).length >= 2) {
      nextShapes = nextShapes.map((shape) =>
        shape.kind === "Frame" && shape.id === frame.id ? nameIllustrationFrame(groupedFrame, nextShapes, changes, keys) : shape,
      );
    }
    const cleaned = dropEmptyCreatedFrames(nextShapes, itemOrder, createdKeys);
    return { shapes: cleaned.shapes, images, itemOrder: cleaned.itemOrder };
  }

  if (looseParts.length < 2) return { shapes: nextShapes, images, itemOrder };

  const grouped = groupCanvasItems({ shapes: nextShapes, images, itemOrder }, looseParts, allocateId());
  if (!grouped) return { shapes: nextShapes, images, itemOrder };
  const name = agentDrawingGroupName(changes);
  const cleaned = dropEmptyCreatedFrames(
    grouped.snapshot.shapes.map((shape) =>
      `shape:${shape.id}` === grouped.key && shape.kind === "Frame" ? { ...shape, name } : shape,
    ),
    grouped.snapshot.itemOrder,
    createdKeys,
  );
  return {
    shapes: cleaned.shapes,
    images: grouped.snapshot.images,
    itemOrder: cleaned.itemOrder,
  };
}

function applyAgentMedia(image: CanvasImage, change: AgentCanvasChange, context: AgentCanvasContext): CanvasImage {
  const update: CanvasAppearanceUpdate = {};
  if (change.crop !== undefined) update.crop = change.crop;
  if (change.grade !== undefined) update.grade = change.grade as CanvasGrade | null;
  if (change.video === null) {
    const current = image.appearance?.video;
    update.video =
      current?.audioStart !== undefined || current?.audioEnd !== undefined
        ? {
            start: 0,
            end: null,
            speed: 1,
            volume: 100,
            ...(current.audioStart !== undefined ? { audioStart: current.audioStart } : {}),
            ...(current.audioEnd !== undefined ? { audioEnd: current.audioEnd } : {}),
          }
        : null;
  } else if (change.video) {
    update.video = {
      ...(change.video.start !== undefined ? { start: change.video.start } : {}),
      ...(change.video.end !== undefined ? { end: change.video.end } : {}),
      ...(change.video.speed !== undefined ? { speed: change.video.speed } : {}),
      ...(change.video.volume !== undefined ? { volume: change.video.volume } : {}),
    };
  }
  const appearance = updateCanvasAppearance(image.appearance, update);
  let next = withCanvasAppearance(image, appearance);
  if (change.crop === undefined || change.width !== undefined || change.height !== undefined) return next;
  const box = context.items.find((item) => item.key === `image:${image.id}`);
  const boxWidth = image.width ?? box?.width;
  const boxHeight = image.height ?? box?.height;
  if (!boxWidth || !boxHeight) return next;
  const from = image.appearance?.crop ?? EMPTY_CANVAS_CROP;
  const to = next.appearance?.crop ?? EMPTY_CANVAS_CROP;
  const fullWidth = boxWidth / ((100 - from.left - from.right) / 100);
  const fullHeight = boxHeight / ((100 - from.top - from.bottom) / 100);
  const width = Math.max(1, (fullWidth * (100 - to.left - to.right)) / 100);
  const height = Math.max(1, (fullHeight * (100 - to.top - to.bottom)) / 100);
  const center = canvasLocalToWorld(image, {
    x: (fullWidth * (to.left - from.left - (to.right - from.right))) / 200,
    y: (fullHeight * (to.top - from.top - (to.bottom - from.bottom))) / 200,
  });
  next = { ...next, x: center.x, y: center.y, width, height };
  return next;
}

function isLight(color: string) {
  const hex = /^#([\da-f]{6})$/i.exec(color)?.[1];
  if (!hex) return false;
  const value = Number.parseInt(hex, 16);
  return 0.299 * (value >> 16) + 0.587 * ((value >> 8) & 255) + 0.114 * (value & 255) > 140;
}
