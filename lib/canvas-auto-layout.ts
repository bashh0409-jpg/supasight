export const CANVAS_SIZINGS = ["fixed", "hug", "fill"] as const;
export type CanvasSizing = (typeof CANVAS_SIZINGS)[number];

export const CANVAS_AUTO_LAYOUT_ALIGNS = ["start", "center", "end"] as const;
export type CanvasAutoLayoutAlign = (typeof CANVAS_AUTO_LAYOUT_ALIGNS)[number];

export type CanvasAutoLayoutDirection = "horizontal" | "vertical";

export const CANVAS_PADDING_SIDES = [
  "paddingTop",
  "paddingRight",
  "paddingBottom",
  "paddingLeft",
] as const;
export type CanvasPaddingSide = (typeof CANVAS_PADDING_SIDES)[number];

export type CanvasAutoLayout = Record<CanvasPaddingSide, number> & {
  direction: CanvasAutoLayoutDirection;
  wrap: boolean;
  gap: number;
  alignX: CanvasAutoLayoutAlign;
  alignY: CanvasAutoLayoutAlign;
};

export type CanvasAutoLayoutItem = {
  autoLayout?: CanvasAutoLayout;
  sizingX?: CanvasSizing;
  sizingY?: CanvasSizing;
  ignoreAutoLayout?: boolean;
};

export const CANVAS_AUTO_LAYOUT_FIELDS = [
  "autoLayout",
  "sizingX",
  "sizingY",
  "ignoreAutoLayout",
] as const;

export const DEFAULT_CANVAS_AUTO_LAYOUT: CanvasAutoLayout = {
  direction: "vertical",
  wrap: false,
  gap: 10,
  paddingTop: 10,
  paddingRight: 10,
  paddingBottom: 10,
  paddingLeft: 10,
  alignX: "start",
  alignY: "start",
};

const MAX_SPACING = 10_000;

export function clampCanvasSpacing(value: unknown, fallback = 0) {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(MAX_SPACING, Math.max(0, Math.round(value * 100) / 100));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function normalizeCanvasAutoLayout(value: unknown): CanvasAutoLayout {
  const source = isRecord(value) ? value : {};
  const d = DEFAULT_CANVAS_AUTO_LAYOUT;
  const align = (input: unknown) =>
    CANVAS_AUTO_LAYOUT_ALIGNS.find((item) => item === input) ?? "start";
  return {
    direction: source.direction === "horizontal" ? "horizontal" : "vertical",
    wrap: source.wrap === true,
    gap: clampCanvasSpacing(source.gap, d.gap),
    paddingTop: clampCanvasSpacing(source.paddingTop, d.paddingTop),
    paddingRight: clampCanvasSpacing(source.paddingRight, d.paddingRight),
    paddingBottom: clampCanvasSpacing(source.paddingBottom, d.paddingBottom),
    paddingLeft: clampCanvasSpacing(source.paddingLeft, d.paddingLeft),
    alignX: align(source.alignX),
    alignY: align(source.alignY),
  };
}

export function normalizeCanvasAutoLayoutItem(
  value: unknown,
  isFrame: boolean,
): CanvasAutoLayoutItem {
  if (!isRecord(value)) return {};
  const result: CanvasAutoLayoutItem = {};
  if (isFrame && isRecord(value.autoLayout)) {
    result.autoLayout = normalizeCanvasAutoLayout(value.autoLayout);
  }
  for (const field of ["sizingX", "sizingY"] as const) {
    const sizing = CANVAS_SIZINGS.find((item) => item === value[field]);
    if (sizing && sizing !== "fixed") result[field] = sizing;
  }
  if (value.ignoreAutoLayout === true) result.ignoreAutoLayout = true;
  return result;
}

export function withCanvasAutoLayoutItem<T extends CanvasAutoLayoutItem>(
  item: T,
  settings: CanvasAutoLayoutItem,
  isFrame: boolean,
): T {
  const next = { ...item };
  for (const field of CANVAS_AUTO_LAYOUT_FIELDS) delete next[field];
  return Object.assign(next, normalizeCanvasAutoLayoutItem(settings, isFrame));
}

export function hasCanvasAutoLayoutItemChanged(
  left: CanvasAutoLayoutItem,
  right: CanvasAutoLayoutItem,
) {
  return (
    (left.sizingX ?? "fixed") !== (right.sizingX ?? "fixed") ||
    (left.sizingY ?? "fixed") !== (right.sizingY ?? "fixed") ||
    Boolean(left.ignoreAutoLayout) !== Boolean(right.ignoreAutoLayout) ||
    JSON.stringify(left.autoLayout ?? null) !==
      JSON.stringify(right.autoLayout ?? null)
  );
}

const FLEX_ALIGN: Record<CanvasAutoLayoutAlign, string> = {
  start: "flex-start",
  center: "center",
  end: "flex-end",
};

export function getCanvasAutoLayoutCss(layout: CanvasAutoLayout) {
  const horizontal = layout.direction === "horizontal";
  const main = FLEX_ALIGN[horizontal ? layout.alignX : layout.alignY];
  const cross = FLEX_ALIGN[horizontal ? layout.alignY : layout.alignX];
  return {
    display: "flex",
    boxSizing: "border-box",
    flexDirection: horizontal ? "row" : "column",
    flexWrap: layout.wrap ? "wrap" : "nowrap",
    gap: `${layout.gap}px`,
    padding: `${layout.paddingTop}px ${layout.paddingRight}px ${layout.paddingBottom}px ${layout.paddingLeft}px`,
    justifyContent: main,
    alignItems: cross,
    alignContent: cross,
  };
}

export type CanvasFlexChild = {
  width: number;
  height: number;
  sizingX: CanvasSizing;
  sizingY: CanvasSizing;
  // Whether the child has intrinsic content on that axis.
  canHugX: boolean;
  canHugY: boolean;
};

export function getCanvasFlexChildCss(
  layout: CanvasAutoLayout,
  parent: { sizingX: CanvasSizing; sizingY: CanvasSizing },
  child: CanvasFlexChild,
) {
  const horizontal = layout.direction === "horizontal";
  const css: Record<string, string> = {
    boxSizing: "border-box",
    flexGrow: "0",
    flexShrink: "0",
    flexBasis: "auto",
    minWidth: "0",
    minHeight: "0",
    alignSelf: "auto",
  };
  for (const axis of ["X", "Y"] as const) {
    const size = axis === "X" ? "width" : "height";
    const sizing = child[`sizing${axis}`];
    const isMain = (axis === "X") === horizontal;
    const parentHugs = parent[`sizing${axis}`] === "hug";
    const canHug = child[`canHug${axis}`];
    if (sizing === "hug" && canHug) {
      css[size] = "max-content";
    } else if (sizing === "fill" && !parentHugs) {
      if (isMain) {
        css.flexGrow = "1";
        css.flexShrink = "1";
        css.flexBasis = "0px";
        css[size] = "auto";
        css[axis === "X" ? "minWidth" : "minHeight"] = "1px";
      } else {
        css.alignSelf = "stretch";
        css[size] = "auto";
        css[axis === "X" ? "minWidth" : "minHeight"] = "1px";
      }
    } else if (sizing === "fill" && canHug) {
      css[size] = "max-content";
    } else {
      css[size] = `${child[size]}px`;
    }
  }
  return css;
}

export function getCanvasFlexRootCss(
  layout: CanvasAutoLayout,
  frame: { width: number; height: number; sizingX: CanvasSizing; sizingY: CanvasSizing },
) {
  return {
    ...getCanvasAutoLayoutCss(layout),
    width: frame.sizingX === "hug" ? "max-content" : `${frame.width}px`,
    height: frame.sizingY === "hug" ? "max-content" : `${frame.height}px`,
    minWidth: "1px",
    minHeight: "1px",
  };
}

type Slot = { x: number; y: number; width: number; height: number };

// Picks where a dragged child belongs among its siblings' current slots.
export function getCanvasAutoLayoutIndex(
  layout: CanvasAutoLayout,
  slots: readonly Slot[],
  point: { x: number; y: number },
) {
  const horizontal = layout.direction === "horizontal";
  const main = (slot: { x: number; y: number }) => (horizontal ? slot.x : slot.y);
  const cross = (slot: { x: number; y: number }) => (horizontal ? slot.y : slot.x);
  const crossSize = (slot: Slot) => (horizontal ? slot.height : slot.width);
  for (let index = 0; index < slots.length; index += 1) {
    const slot = slots[index];
    if (layout.wrap) {
      const half = crossSize(slot) / 2;
      if (cross(point) < cross(slot) - half) return index;
      if (cross(point) > cross(slot) + half) continue;
    }
    if (main(point) < main(slot)) return index;
  }
  return slots.length;
}

export function inferCanvasAutoLayoutDirection(
  items: readonly { x: number; y: number }[],
): CanvasAutoLayoutDirection {
  if (items.length < 2) return "vertical";
  const xs = items.map((item) => item.x);
  const ys = items.map((item) => item.y);
  const spreadX = Math.max(...xs) - Math.min(...xs);
  const spreadY = Math.max(...ys) - Math.min(...ys);
  return spreadX > spreadY ? "horizontal" : "vertical";
}

export function reorderCanvasChildren(
  children: readonly string[],
  key: string,
  flowKeys: readonly string[],
  index: number,
) {
  const others = flowKeys.filter((item) => item !== key);
  const rest = children.filter((item) => item !== key);
  const anchor = others[index];
  if (anchor !== undefined) {
    const at = rest.indexOf(anchor);
    rest.splice(at < 0 ? rest.length : at, 0, key);
  } else {
    const last = others.at(-1);
    const at = last === undefined ? rest.length - 1 : rest.indexOf(last);
    rest.splice(at + 1, 0, key);
  }
  return rest;
}
