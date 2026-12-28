export const DEFAULT_CANVAS_TEXT_WIDTH = 240;
export const DEFAULT_CANVAS_TEXT_HEIGHT = 40;
export const DEFAULT_CANVAS_TEXT_FONT_SIZE = 16;
export const DEFAULT_CANVAS_TEXT_FONT_FAMILY = "Geist";
export const MIN_CANVAS_TEXT_WIDTH = 48;
export const MIN_CANVAS_TEXT_HEIGHT = 32;
export const MAX_CANVAS_TEXT_LENGTH = 4000;
export const MAX_CANVAS_TEXT_SIZE = 4000;
export const MIN_CANVAS_TEXT_FONT_SIZE = 1;
export const MAX_CANVAS_TEXT_FONT_SIZE = 1000;

export const CANVAS_TEXT_SIZE_UNITS = ["px", "rem", "fit"] as const;
export const CANVAS_TEXT_TRACKING_UNITS = ["em", "px"] as const;
export const CANVAS_TEXT_LEADING_UNITS = ["px", "em", "%"] as const;
export const CANVAS_TEXT_ALIGNS = ["left", "center", "right", "justify"] as const;
export const CANVAS_TEXT_VERTICAL_ALIGNS = ["top", "middle", "bottom"] as const;
export const CANVAS_TEXT_CASES = [
  "none",
  "uppercase",
  "lowercase",
  "capitalize",
] as const;
export const CANVAS_TEXT_DECORATIONS = [
  "underline",
  "strikethrough",
  "italic",
] as const;
export type CanvasTextDecoration = (typeof CANVAS_TEXT_DECORATIONS)[number];
// Decorations combine, stored in a fixed order such as "underline italic".
export type CanvasTextDecorations =
  | "none"
  | CanvasTextDecoration
  | "underline strikethrough"
  | "underline italic"
  | "strikethrough italic"
  | "underline strikethrough italic";

export type CanvasTextTypography = {
  fontFamily: string;
  fontWeight: number;
  color: string | null;
  opacity: number;
  fontSize: number;
  sizeUnit: (typeof CANVAS_TEXT_SIZE_UNITS)[number];
  letterSpacing: number;
  letterSpacingUnit: (typeof CANVAS_TEXT_TRACKING_UNITS)[number];
  lineHeight: number;
  lineHeightUnit: (typeof CANVAS_TEXT_LEADING_UNITS)[number];
  textAlign: (typeof CANVAS_TEXT_ALIGNS)[number];
  verticalAlign: (typeof CANVAS_TEXT_VERTICAL_ALIGNS)[number];
  textCase: (typeof CANVAS_TEXT_CASES)[number];
  decoration: CanvasTextDecorations;
};

export type CanvasTextTypographyUpdate = Partial<CanvasTextTypography> & {
  decorationToggle?: { decoration: CanvasTextDecoration; enabled: boolean };
};

export function hasCanvasTextDecoration(
  decorations: CanvasTextDecorations,
  decoration: CanvasTextDecoration,
) {
  return decorations.split(" ").includes(decoration);
}

function joinCanvasTextDecorations(
  decorations: readonly string[],
): CanvasTextDecorations {
  const active = CANVAS_TEXT_DECORATIONS.filter((item) =>
    decorations.includes(item),
  );
  return active.length > 0
    ? (active.join(" ") as CanvasTextDecorations)
    : "none";
}

export function setCanvasTextDecoration(
  decorations: CanvasTextDecorations,
  decoration: CanvasTextDecoration,
  enabled: boolean,
) {
  const others = decorations.split(" ").filter((item) => item !== decoration);
  return joinCanvasTextDecorations(enabled ? [...others, decoration] : others);
}

function normalizeCanvasTextDecorations(
  value: unknown,
  fallback: CanvasTextDecorations,
): CanvasTextDecorations {
  if (value === "none") return "none";
  const parts = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? value.trim().split(/\s+/)
      : [];
  if (
    parts.length === 0 ||
    !parts.every((part) =>
      (CANVAS_TEXT_DECORATIONS as readonly unknown[]).includes(part),
    )
  ) {
    return fallback;
  }
  return joinCanvasTextDecorations(parts as string[]);
}

// Character-level styles that can vary inside one text layer.
export const CANVAS_TEXT_RUN_FIELDS = [
  "fontFamily",
  "fontWeight",
  "color",
  "opacity",
  "fontSize",
  "letterSpacing",
  "letterSpacingUnit",
  "lineHeight",
  "lineHeightUnit",
  "textCase",
  "decoration",
] as const satisfies readonly (keyof CanvasTextTypography)[];

export type CanvasTextRunField = (typeof CANVAS_TEXT_RUN_FIELDS)[number];
export type CanvasTextRunStyle = Partial<
  Pick<CanvasTextTypography, CanvasTextRunField>
>;
export type CanvasTextRun = {
  start: number;
  end: number;
  style: CanvasTextRunStyle;
};
export type CanvasTextRange = { start: number; end: number };
export type CanvasTextSegment = CanvasTextRange & {
  typography: CanvasTextTypography;
};

export type CanvasTextShape = {
  id: number;
  kind: "Text";
  x: number;
  y: number;
  text: string;
  width: number;
  height: number;
  fontSize: number;
  autoHeight?: boolean;
  runs?: CanvasTextRun[];
} & Partial<Omit<CanvasTextTypography, "fontSize">>;

export const DEFAULT_CANVAS_TEXT_TYPOGRAPHY: CanvasTextTypography = {
  fontFamily: DEFAULT_CANVAS_TEXT_FONT_FAMILY,
  fontWeight: 400,
  color: null,
  opacity: 100,
  fontSize: DEFAULT_CANVAS_TEXT_FONT_SIZE,
  sizeUnit: "px",
  letterSpacing: 0,
  letterSpacingUnit: "em",
  lineHeight: 1.25,
  lineHeightUnit: "em",
  textAlign: "left",
  verticalAlign: "top",
  textCase: "none",
  decoration: "none",
};

const TRACKING_LIMITS: Record<CanvasTextTypography["letterSpacingUnit"], number> = {
  em: 2,
  px: 200,
};

const LEADING_LIMITS: Record<CanvasTextTypography["lineHeightUnit"], number> = {
  px: 4000,
  em: 10,
  "%": 1000,
};

function isCanvasRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function clampCanvasNumber(
  value: unknown,
  fallback: number,
  min: number,
  max: number,
) {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.min(max, Math.max(min, value))
    : fallback;
}

function roundTo(value: number, digits: number) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function pickOption<T extends string>(
  value: unknown,
  options: readonly T[],
  fallback: T,
): T {
  return options.find((option) => option === value) ?? fallback;
}

function normalizeFontFamily(value: unknown, fallback: string) {
  if (typeof value !== "string") return fallback;
  const family = value.trim();
  return family && family.length <= 100 && /^[\p{L}\p{N} .'&+-]+$/u.test(family)
    ? family
    : fallback;
}

function normalizeTextColor(value: unknown, fallback: string | null) {
  if (value === null) return null;
  if (typeof value !== "string") return fallback;
  const color = value.trim();
  if (/^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.test(color)) return color;
  if (
    /^rgba?\(\s*[\d.]+%?\s*,\s*[\d.]+%?\s*,\s*[\d.]+%?\s*(?:,\s*[\d.]+%?\s*)?\)$/i.test(
      color,
    )
  ) {
    return color;
  }
  return fallback;
}

export function normalizeCanvasTextTypography(
  value: Record<string, unknown>,
  base: CanvasTextTypography = DEFAULT_CANVAS_TEXT_TYPOGRAPHY,
): CanvasTextTypography {
  const letterSpacingUnit = pickOption(
    value.letterSpacingUnit,
    CANVAS_TEXT_TRACKING_UNITS,
    base.letterSpacingUnit,
  );
  const lineHeightUnit = pickOption(
    value.lineHeightUnit,
    CANVAS_TEXT_LEADING_UNITS,
    base.lineHeightUnit,
  );
  const trackingLimit = TRACKING_LIMITS[letterSpacingUnit];
  const weight = clampCanvasNumber(value.fontWeight, base.fontWeight, 100, 900);

  return {
    fontFamily: normalizeFontFamily(value.fontFamily, base.fontFamily),
    fontWeight: Math.round(weight / 100) * 100,
    color: normalizeTextColor(value.color, base.color),
    opacity: roundTo(clampCanvasNumber(value.opacity, base.opacity, 0, 100), 2),
    fontSize: roundTo(
      clampCanvasNumber(
        value.fontSize,
        base.fontSize,
        MIN_CANVAS_TEXT_FONT_SIZE,
        MAX_CANVAS_TEXT_FONT_SIZE,
      ),
      2,
    ),
    sizeUnit: pickOption(value.sizeUnit, CANVAS_TEXT_SIZE_UNITS, base.sizeUnit),
    letterSpacing: roundTo(
      clampCanvasNumber(
        value.letterSpacing,
        base.letterSpacing,
        -trackingLimit,
        trackingLimit,
      ),
      3,
    ),
    letterSpacingUnit,
    lineHeight: roundTo(
      clampCanvasNumber(
        value.lineHeight,
        base.lineHeight,
        0,
        LEADING_LIMITS[lineHeightUnit],
      ),
      3,
    ),
    lineHeightUnit,
    textAlign: pickOption(value.textAlign, CANVAS_TEXT_ALIGNS, base.textAlign),
    verticalAlign: pickOption(
      value.verticalAlign,
      CANVAS_TEXT_VERTICAL_ALIGNS,
      base.verticalAlign,
    ),
    textCase: pickOption(value.textCase, CANVAS_TEXT_CASES, base.textCase),
    decoration: normalizeCanvasTextDecorations(value.decoration, base.decoration),
  };
}

export function getCanvasTextTypography(
  shape: CanvasTextShape,
): CanvasTextTypography {
  return normalizeCanvasTextTypography(shape);
}

export function getCanvasTextFontStack(family: string) {
  return family === DEFAULT_CANVAS_TEXT_FONT_FAMILY
    ? "var(--font-geist-sans), sans-serif"
    : `"${family}", var(--font-geist-sans), sans-serif`;
}

export function getCanvasTextLineHeightPx(
  typography: CanvasTextTypography,
  fontSize = typography.fontSize,
) {
  if (typography.lineHeightUnit === "em") {
    return typography.lineHeight * fontSize;
  }
  if (typography.lineHeightUnit === "%") {
    return (typography.lineHeight / 100) * fontSize;
  }
  return typography.sizeUnit === "fit"
    ? (typography.lineHeight / typography.fontSize) * fontSize
    : typography.lineHeight;
}

export function getCanvasTextLetterSpacingPx(
  typography: CanvasTextTypography,
  fontSize = typography.fontSize,
) {
  if (typography.letterSpacingUnit === "em") {
    return typography.letterSpacing * fontSize;
  }
  return typography.sizeUnit === "fit"
    ? (typography.letterSpacing / typography.fontSize) * fontSize
    : typography.letterSpacing;
}

export function getCanvasTextCss(
  typography: CanvasTextTypography,
  fontSize = typography.fontSize,
) {
  return {
    fontFamily: getCanvasTextFontStack(typography.fontFamily),
    fontWeight: typography.fontWeight,
    fontSize: `${fontSize}px`,
    letterSpacing: `${getCanvasTextLetterSpacingPx(typography, fontSize)}px`,
    lineHeight: `${getCanvasTextLineHeightPx(typography, fontSize)}px`,
    textAlign: typography.textAlign,
    textTransform: typography.textCase,
    textDecorationLine:
      [
        hasCanvasTextDecoration(typography.decoration, "underline")
          ? "underline"
          : "",
        hasCanvasTextDecoration(typography.decoration, "strikethrough")
          ? "line-through"
          : "",
      ]
        .filter(Boolean)
        .join(" ") || "none",
    fontStyle: hasCanvasTextDecoration(typography.decoration, "italic")
      ? "italic"
      : "normal",
    color: typography.color ?? undefined,
    opacity: typography.opacity / 100,
  } as const;
}

const PAIRED_RUN_FIELDS: Partial<Record<CanvasTextRunField, CanvasTextRunField>> =
  {
    letterSpacing: "letterSpacingUnit",
    letterSpacingUnit: "letterSpacing",
    lineHeight: "lineHeightUnit",
    lineHeightUnit: "lineHeight",
  };

function getRunStyle(
  base: CanvasTextTypography,
  typography: CanvasTextTypography,
): CanvasTextRunStyle {
  const style: CanvasTextRunStyle = {};
  for (const field of CANVAS_TEXT_RUN_FIELDS) {
    const pair = PAIRED_RUN_FIELDS[field];
    if (
      typography[field] !== base[field] ||
      (pair !== undefined && typography[pair] !== base[pair])
    ) {
      Object.assign(style, { [field]: typography[field] });
    }
  }
  return style;
}

function hasRunStyle(style: CanvasTextRunStyle) {
  return Object.keys(style).length > 0;
}

function isSameRunStyle(left: CanvasTextRunStyle, right: CanvasTextRunStyle) {
  return CANVAS_TEXT_RUN_FIELDS.every((field) => left[field] === right[field]);
}

function pushRun(runs: CanvasTextRun[], run: CanvasTextRun) {
  if (run.end <= run.start || !hasRunStyle(run.style)) return;
  const previous = runs.at(-1);
  if (
    previous &&
    previous.end === run.start &&
    isSameRunStyle(previous.style, run.style)
  ) {
    runs[runs.length - 1] = { ...previous, end: run.end };
    return;
  }
  runs.push(run);
}

export function normalizeCanvasTextRuns(
  value: unknown,
  length: number,
  base: CanvasTextTypography,
): CanvasTextRun[] {
  if (!Array.isArray(value)) return [];
  const candidates = value
    .filter(
      (run): run is Record<string, unknown> =>
        isCanvasRecord(run) &&
        Number.isInteger(run.start) &&
        Number.isInteger(run.end) &&
        isCanvasRecord(run.style),
    )
    .sort((left, right) => (left.start as number) - (right.start as number));

  const runs: CanvasTextRun[] = [];
  let cursor = 0;
  for (const candidate of candidates) {
    const start = Math.max(cursor, candidate.start as number);
    const end = Math.min(length, candidate.end as number);
    if (end <= start) continue;
    const source = candidate.style as Record<string, unknown>;
    const update: Record<string, unknown> = {};
    for (const field of CANVAS_TEXT_RUN_FIELDS) {
      if (source[field] !== undefined) update[field] = source[field];
    }
    pushRun(runs, {
      start,
      end,
      style: getRunStyle(base, normalizeCanvasTextTypography(update, base)),
    });
    cursor = end;
  }
  return runs;
}

export function getCanvasTextSegments(
  base: CanvasTextTypography,
  length: number,
  runs: readonly CanvasTextRun[] = [],
): CanvasTextSegment[] {
  const segments: CanvasTextSegment[] = [];
  let cursor = 0;
  for (const run of runs) {
    const start = Math.max(cursor, run.start);
    const end = Math.min(length, run.end);
    if (end <= start) continue;
    if (start > cursor) segments.push({ start: cursor, end: start, typography: base });
    segments.push({ start, end, typography: { ...base, ...run.style } });
    cursor = end;
  }
  if (cursor < length) {
    segments.push({ start: cursor, end: length, typography: base });
  }
  return segments;
}

function segmentsToRuns(
  base: CanvasTextTypography,
  segments: readonly CanvasTextSegment[],
) {
  const runs: CanvasTextRun[] = [];
  for (const segment of segments) {
    pushRun(runs, {
      start: segment.start,
      end: segment.end,
      style: getRunStyle(base, segment.typography),
    });
  }
  return runs;
}

export function getCanvasTextSelectionTypography(
  base: CanvasTextTypography,
  length: number,
  runs: readonly CanvasTextRun[] = [],
  range?: CanvasTextRange | null,
) {
  const start = range?.start ?? 0;
  const end = range?.end ?? length;
  const selected = getCanvasTextSegments(base, length, runs).filter(
    (segment) => segment.end > start && segment.start < end,
  );
  const typography = selected[0]?.typography ?? base;
  const mixed = CANVAS_TEXT_RUN_FIELDS.filter((field) =>
    selected.some((segment) => segment.typography[field] !== typography[field]),
  );
  const decorations = joinCanvasTextDecorations(
    CANVAS_TEXT_DECORATIONS.filter((decoration) =>
      (selected.length > 0 ? selected : [{ typography }]).every((segment) =>
        hasCanvasTextDecoration(segment.typography.decoration, decoration),
      ),
    ),
  );
  return { typography, mixed, decorations };
}

export function applyCanvasTextTypographyUpdate(
  base: CanvasTextTypography,
  length: number,
  runs: readonly CanvasTextRun[],
  update: CanvasTextTypographyUpdate,
  range?: CanvasTextRange | null,
): { typography: CanvasTextTypography; runs: CanvasTextRun[] } {
  const selection =
    range && range.end > range.start && !(range.start <= 0 && range.end >= length)
      ? range
      : null;
  const shown = getCanvasTextSelectionTypography(base, length, runs, selection)
    .typography;

  const fields = new Set<CanvasTextRunField>();
  const runUpdate: Record<string, unknown> = {};
  for (const field of CANVAS_TEXT_RUN_FIELDS) {
    if (update[field] === undefined) continue;
    fields.add(field);
    runUpdate[field] = update[field];
    const pair = PAIRED_RUN_FIELDS[field];
    if (pair) {
      fields.add(pair);
      runUpdate[pair] = update[pair] ?? shown[pair];
    }
  }

  const layerUpdate: Record<string, unknown> = { ...update };
  if (selection) {
    for (const field of CANVAS_TEXT_RUN_FIELDS) delete layerUpdate[field];
  } else {
    Object.assign(layerUpdate, runUpdate);
  }
  const nextBase = normalizeCanvasTextTypography(layerUpdate, base);
  const toggle = update.decorationToggle;
  const toggleDecoration = (typography: CanvasTextTypography) =>
    toggle
      ? setCanvasTextDecoration(
          typography.decoration,
          toggle.decoration,
          toggle.enabled,
        )
      : typography.decoration;
  if (toggle && !selection) nextBase.decoration = toggleDecoration(nextBase);

  const segments: CanvasTextSegment[] = [];
  for (const segment of getCanvasTextSegments(base, length, runs)) {
    const current: CanvasTextTypography = { ...segment.typography };
    for (const key of Object.keys(nextBase) as (keyof CanvasTextTypography)[]) {
      if (!(CANVAS_TEXT_RUN_FIELDS as readonly string[]).includes(key)) {
        Object.assign(current, { [key]: nextBase[key] });
      }
    }
    if (!selection) {
      for (const field of fields) {
        Object.assign(current, { [field]: nextBase[field] });
      }
      current.decoration = toggleDecoration(current);
      segments.push({ ...segment, typography: current });
      continue;
    }
    const start = Math.max(segment.start, selection.start);
    const end = Math.min(segment.end, selection.end);
    if (end <= start) {
      segments.push({ ...segment, typography: current });
      continue;
    }
    if (start > segment.start) {
      segments.push({ start: segment.start, end: start, typography: current });
    }
    const updated = normalizeCanvasTextTypography(runUpdate, current);
    updated.decoration = toggleDecoration(updated);
    segments.push({ start, end, typography: updated });
    if (end < segment.end) {
      segments.push({ start: end, end: segment.end, typography: current });
    }
  }

  const nextRuns = segmentsToRuns(nextBase, segments);
  if (nextRuns.length === 1 && nextRuns[0].start === 0 && nextRuns[0].end === length) {
    return {
      typography: { ...nextBase, ...nextRuns[0].style },
      runs: [],
    };
  }
  return { typography: nextBase, runs: nextRuns };
}

export function rebaseCanvasTextRuns(
  base: CanvasTextTypography,
  runs: readonly CanvasTextRun[],
  previous: string,
  next: string,
  caret?: number,
): CanvasTextRun[] {
  if (runs.length === 0 || previous === next) return [...runs];

  const limit = Math.min(previous.length, next.length);
  const inserted = Math.max(0, next.length - previous.length);
  const prefixLimit =
    caret === undefined ? limit : Math.min(limit, Math.max(0, caret - inserted));
  let prefix = 0;
  while (prefix < prefixLimit && previous[prefix] === next[prefix]) prefix += 1;
  let suffix = 0;
  while (
    suffix < limit - prefix &&
    previous[previous.length - 1 - suffix] === next[next.length - 1 - suffix]
  ) {
    suffix += 1;
  }

  const removedEnd = previous.length - suffix;
  const insertedEnd = next.length - suffix;
  const delta = next.length - previous.length;
  const segments = getCanvasTextSegments(base, previous.length, runs);
  const at = (index: number) =>
    segments.find((segment) => segment.start <= index && index < segment.end)
      ?.typography ?? base;

  const result: CanvasTextSegment[] = [];
  for (const segment of segments) {
    if (segment.start < prefix) {
      result.push({ ...segment, end: Math.min(segment.end, prefix) });
    }
  }
  if (insertedEnd > prefix) {
    const source =
      removedEnd > prefix ? prefix : prefix > 0 ? prefix - 1 : 0;
    result.push({ start: prefix, end: insertedEnd, typography: at(source) });
  }
  for (const segment of segments) {
    if (segment.end > removedEnd) {
      result.push({
        start: Math.max(segment.start, removedEnd) + delta,
        end: segment.end + delta,
        typography: segment.typography,
      });
    }
  }
  return segmentsToRuns(base, result);
}

export function getCanvasTextSegmentCss(
  base: CanvasTextTypography,
  segment: CanvasTextTypography,
  fontSize = base.fontSize,
) {
  const css = getCanvasTextCss(
    segment,
    segment.fontSize * (fontSize / base.fontSize),
  );
  return {
    fontFamily: css.fontFamily,
    fontWeight: css.fontWeight,
    fontSize: css.fontSize,
    letterSpacing: css.letterSpacing,
    lineHeight: css.lineHeight,
    textTransform: css.textTransform,
    textDecorationLine: css.textDecorationLine,
    fontStyle: css.fontStyle,
    color: css.color,
    opacity: css.opacity,
  };
}

export function withCanvasTextRuns(
  shape: CanvasTextShape,
  runs: CanvasTextRun[],
): CanvasTextShape {
  const next = { ...shape };
  if (runs.length > 0) next.runs = runs;
  else delete next.runs;
  return next;
}

export function getCanvasTextTitle(text: string) {
  const title = text.replace(/\s+/g, " ").trim();
  return title ? title.slice(0, 80) : "Text";
}

export function normalizeCanvasTextShape(
  value: unknown,
): CanvasTextShape | null {
  if (!isCanvasRecord(value) || value.kind !== "Text") return null;
  if (
    typeof value.id !== "number" ||
    !Number.isInteger(value.id) ||
    typeof value.x !== "number" ||
    !Number.isFinite(value.x) ||
    typeof value.y !== "number" ||
    !Number.isFinite(value.y)
  ) {
    return null;
  }

  const text =
    typeof value.text === "string"
      ? value.text.slice(0, MAX_CANVAS_TEXT_LENGTH)
      : "";
  if (!text.trim()) return null;

  const typography = normalizeCanvasTextTypography(value);
  const storedTypography: Partial<CanvasTextTypography> = {};
  for (const key of Object.keys(typography) as (keyof CanvasTextTypography)[]) {
    if (key !== "fontSize" && value[key] !== undefined) {
      Object.assign(storedTypography, { [key]: typography[key] });
    }
  }
  if (value.lineHeight !== undefined || value.lineHeightUnit !== undefined) {
    storedTypography.lineHeight = typography.lineHeight;
    storedTypography.lineHeightUnit = typography.lineHeightUnit;
  }
  if (
    value.letterSpacing !== undefined ||
    value.letterSpacingUnit !== undefined
  ) {
    storedTypography.letterSpacing = typography.letterSpacing;
    storedTypography.letterSpacingUnit = typography.letterSpacingUnit;
  }

  const runs = normalizeCanvasTextRuns(value.runs, text.length, typography);

  return {
    ...storedTypography,
    ...(runs.length > 0 ? { runs } : {}),
    id: value.id,
    kind: "Text",
    x: value.x,
    y: value.y,
    text,
    width: Math.round(
      clampCanvasNumber(
        value.width,
        DEFAULT_CANVAS_TEXT_WIDTH,
        MIN_CANVAS_TEXT_WIDTH,
        MAX_CANVAS_TEXT_SIZE,
      ),
    ),
    height: Math.round(
      clampCanvasNumber(
        value.height,
        DEFAULT_CANVAS_TEXT_HEIGHT,
        MIN_CANVAS_TEXT_HEIGHT,
        MAX_CANVAS_TEXT_SIZE,
      ),
    ),
    fontSize: typography.fontSize,
    ...(typeof value.autoHeight === "boolean"
      ? { autoHeight: value.autoHeight }
      : {}),
  };
}

export function normalizeCanvasShapeRecords(value: unknown) {
  if (!Array.isArray(value)) return [];

  const shapes: Array<CanvasTextShape | Record<string, unknown>> = [];
  const seenIds = new Set<number>();
  for (const candidate of value) {
    if (!isCanvasRecord(candidate)) continue;
    if (
      typeof candidate.id !== "number" ||
      !Number.isInteger(candidate.id) ||
      seenIds.has(candidate.id) ||
      typeof candidate.x !== "number" ||
      !Number.isFinite(candidate.x) ||
      typeof candidate.y !== "number" ||
      !Number.isFinite(candidate.y) ||
      typeof candidate.kind !== "string"
    ) {
      continue;
    }

    if (candidate.kind === "Text") {
      const textShape = normalizeCanvasTextShape(candidate);
      if (!textShape) continue;
      seenIds.add(textShape.id);
      shapes.push(textShape);
      continue;
    }

    seenIds.add(candidate.id);
    shapes.push(candidate);
  }

  return shapes;
}
