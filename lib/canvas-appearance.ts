export type CanvasStroke = { color: string; width: number };
export type CanvasShadow = { color: string; x: number; y: number; blur: number };

// Top left, top right, bottom right, bottom left.
export type CanvasCornerRadii = [number, number, number, number];

export const CANVAS_IMAGE_FITS = ["stretch", "cover", "contain"] as const;
export type CanvasImageFit = (typeof CANVAS_IMAGE_FITS)[number];

// Percent of the source image trimmed from each side.
export type CanvasCrop = { top: number; right: number; bottom: number; left: number };
export const CANVAS_CROP_SIDES = ["top", "right", "bottom", "left"] as const;
export type CanvasCropSide = (typeof CANVAS_CROP_SIDES)[number];
export const EMPTY_CANVAS_CROP: CanvasCrop = { top: 0, right: 0, bottom: 0, left: 0 };

export const CANVAS_HSL_BANDS = [
  { id: "red", label: "Red", hue: 0, color: "#ef4444" },
  { id: "orange", label: "Orange", hue: 30, color: "#f97316" },
  { id: "yellow", label: "Yellow", hue: 60, color: "#eab308" },
  { id: "green", label: "Green", hue: 120, color: "#22c55e" },
  { id: "aqua", label: "Aqua", hue: 180, color: "#06b6d4" },
  { id: "blue", label: "Blue", hue: 240, color: "#3b82f6" },
  { id: "purple", label: "Purple", hue: 270, color: "#8b5cf6" },
  { id: "magenta", label: "Magenta", hue: 300, color: "#d946ef" },
] as const;
export type CanvasHslBand = (typeof CANVAS_HSL_BANDS)[number]["id"];
export const CANVAS_HSL_CHANNELS = ["Hue", "Sat", "Lum"] as const;
export type CanvasHslChannel = (typeof CANVAS_HSL_CHANNELS)[number];
export const CANVAS_HSL_FIELDS = CANVAS_HSL_BANDS.flatMap(({ id }) =>
  CANVAS_HSL_CHANNELS.map((channel) => `${id}${channel}` as const),
);

const CANVAS_BASE_GRADE_FIELDS = [
  "exposure",
  "brightness",
  "contrast",
  "highlights",
  "shadows",
  "saturation",
  "temperature",
  "tint",
  "hue",
  "fade",
  "liftX",
  "liftY",
  "lift",
  "gammaX",
  "gammaY",
  "gamma",
  "gainX",
  "gainY",
  "gain",
  "vignette",
  "grain",
] as const;
export const CANVAS_GRADE_FIELDS = [...CANVAS_BASE_GRADE_FIELDS, ...CANVAS_HSL_FIELDS];
export const CANVAS_GRADE_WHEELS = ["lift", "gamma", "gain"] as const;
export type CanvasGradeWheel = (typeof CANVAS_GRADE_WHEELS)[number];
export type CanvasGradeField = (typeof CANVAS_GRADE_FIELDS)[number];
export const CANVAS_CURVE_CHANNELS = ["luma", "red", "green", "blue"] as const;
export type CanvasGradeCurveChannel = (typeof CANVAS_CURVE_CHANNELS)[number];
export type CanvasGradeCurvePoint = [number, number];
export type CanvasGradeCurves = Partial<Record<CanvasGradeCurveChannel, CanvasGradeCurvePoint[]>>;
export type CanvasGrade = Partial<Record<CanvasGradeField, number>> & {
  curves?: CanvasGradeCurves;
};

export function getCanvasGradeRange(field: CanvasGradeField) {
  return field === "hue" ? 180 : 100;
}

// Video trim in source seconds. A missing end plays to the end of the file.
export type CanvasVideoClip = {
  start?: number;
  end?: number;
  speed?: number;
  audioStart?: number;
  audioEnd?: number;
  volume?: number;
};
export const CANVAS_VIDEO_SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2] as const;
export const MIN_CANVAS_VIDEO_CLIP = 0.1;
const MAX_CANVAS_VIDEO_TIME = 24 * 60 * 60;

export function getCanvasVideoRange(clip: CanvasVideoClip | undefined, duration: number) {
  const minimum = Math.min(MIN_CANVAS_VIDEO_CLIP, duration);
  const end = Math.min(duration, Math.max(minimum, clip?.end ?? duration));
  const start = Math.max(0, Math.min(clip?.start ?? 0, end - minimum));
  return { start, end };
}

export function getCanvasAudioRange(clip: CanvasVideoClip | undefined, duration: number) {
  return getCanvasVideoRange({ start: clip?.audioStart, end: clip?.audioEnd }, duration);
}

export type CanvasAppearance = {
  opacity?: number;
  radius?: number;
  corners?: CanvasCornerRadii;
  stroke?: CanvasStroke;
  shadow?: CanvasShadow;
  fit?: CanvasImageFit;
  crop?: CanvasCrop;
  grade?: CanvasGrade;
  video?: CanvasVideoClip;
};

export type CanvasAppearanceItem = { appearance?: CanvasAppearance };

export type CanvasAppearanceUpdate = {
  opacity?: number;
  radius?: number;
  corner?: { index: 0 | 1 | 2 | 3; value: number };
  stroke?: Partial<CanvasStroke> | null;
  shadow?: Partial<CanvasShadow> | null;
  fit?: CanvasImageFit;
  crop?: Partial<CanvasCrop> | null;
  grade?: CanvasGrade | null;
  replaceGrade?: CanvasGrade;
  video?: {
    start?: number;
    end?: number | null;
    speed?: number;
    audioStart?: number;
    audioEnd?: number | null;
    volume?: number;
  } | null;
};

export const DEFAULT_CANVAS_SHAPE_FILL = "#a1a1aa";
export const DEFAULT_CANVAS_STROKE: CanvasStroke = { color: "#000000", width: 1 };
export const DEFAULT_CANVAS_SHADOW: CanvasShadow = {
  color: "rgba(0, 0, 0, 0.25)",
  x: 0,
  y: 4,
  blur: 12,
};

const MAX_LENGTH = 2000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function number(value: unknown, fallback: number, min: number, max: number) {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.round(Math.min(max, Math.max(min, value)) * 100) / 100;
}

export function normalizeCanvasColor(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const color = value.trim();
  if (/^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.test(color)) return color;
  if (/^rgba?\(\s*[\d.]+%?\s*,\s*[\d.]+%?\s*,\s*[\d.]+%?\s*(?:,\s*[\d.]+%?\s*)?\)$/i.test(color)) {
    return color;
  }
  return null;
}

export function normalizeCanvasAppearance(value: unknown): CanvasAppearance | undefined {
  if (!isRecord(value)) return undefined;
  const appearance: CanvasAppearance = {};
  const opacity = number(value.opacity, 100, 0, 100);
  if (opacity !== 100) appearance.opacity = opacity;
  const radius = number(value.radius, 0, 0, MAX_LENGTH);
  const corners = Array.isArray(value.corners) && value.corners.length === 4
    ? (value.corners.map((corner) => number(corner, radius, 0, MAX_LENGTH)) as CanvasCornerRadii)
    : null;
  if (corners && corners.some((corner) => corner !== corners[0])) {
    appearance.corners = corners;
  } else {
    const uniform = corners ? corners[0] : radius;
    if (uniform > 0) appearance.radius = uniform;
  }
  if (isRecord(value.stroke)) {
    appearance.stroke = {
      color: normalizeCanvasColor(value.stroke.color) ?? DEFAULT_CANVAS_STROKE.color,
      width: number(value.stroke.width, DEFAULT_CANVAS_STROKE.width, 0, 200),
    };
  }
  if (isRecord(value.shadow)) {
    appearance.shadow = {
      color: normalizeCanvasColor(value.shadow.color) ?? DEFAULT_CANVAS_SHADOW.color,
      x: number(value.shadow.x, DEFAULT_CANVAS_SHADOW.x, -MAX_LENGTH, MAX_LENGTH),
      y: number(value.shadow.y, DEFAULT_CANVAS_SHADOW.y, -MAX_LENGTH, MAX_LENGTH),
      blur: number(value.shadow.blur, DEFAULT_CANVAS_SHADOW.blur, 0, MAX_LENGTH),
    };
  }
  if (value.fit === "cover" || value.fit === "contain") appearance.fit = value.fit;
  if (isRecord(value.crop)) {
    const source = value.crop;
    const crop = { ...EMPTY_CANVAS_CROP };
    for (const side of CANVAS_CROP_SIDES) crop[side] = number(source[side], 0, 0, 95);
    for (const [a, b] of [["left", "right"], ["top", "bottom"]] as const) {
      if (crop[a] + crop[b] > 95) crop[b] = Math.max(0, 95 - crop[a]);
    }
    if (CANVAS_CROP_SIDES.some((side) => crop[side] > 0)) appearance.crop = crop;
  }
  if (isRecord(value.grade)) {
    const grade: CanvasGrade = {};
    for (const field of CANVAS_GRADE_FIELDS) {
      const range = getCanvasGradeRange(field);
      const amount = number(value.grade[field], 0, field === "fade" || field === "grain" ? 0 : -range, range);
      if (amount !== 0) grade[field] = amount;
    }
    if (isRecord(value.grade.curves)) {
      const curves: CanvasGradeCurves = {};
      for (const channel of CANVAS_CURVE_CHANNELS) {
        const raw = value.grade.curves[channel];
        if (!Array.isArray(raw)) continue;
        const points = raw
          .filter((point): point is unknown[] => Array.isArray(point) && point.length >= 2)
          .map((point) => [
            number(point[0], 0, 0, 100),
            number(point[1], 0, 0, 100),
          ] as CanvasGradeCurvePoint)
          .sort((a, b) => a[0] - b[0]);
        if (points.length >= 2) curves[channel] = points;
      }
      if (Object.keys(curves).length > 0) grade.curves = curves;
    }
    if (Object.keys(grade).length > 0) appearance.grade = grade;
  }
  if (isRecord(value.video)) {
    const video: CanvasVideoClip = {};
    const start = number(value.video.start, 0, 0, MAX_CANVAS_VIDEO_TIME);
    const end = number(value.video.end, 0, 0, MAX_CANVAS_VIDEO_TIME);
    const speed = number(value.video.speed, 1, 0.25, 2);
    if (start > 0) video.start = start;
    if (end > 0) video.end = Math.max(end, Math.round((start + MIN_CANVAS_VIDEO_CLIP) * 100) / 100);
    if (speed !== 1) video.speed = speed;
    const audioStart = number(value.video.audioStart, 0, 0, MAX_CANVAS_VIDEO_TIME);
    const audioEnd = number(value.video.audioEnd, 0, 0, MAX_CANVAS_VIDEO_TIME);
    const volume = Math.round(number(value.video.volume, 100, 0, 100));
    if (audioStart > 0) video.audioStart = audioStart;
    if (audioEnd > 0) video.audioEnd = Math.max(audioEnd, Math.round((audioStart + MIN_CANVAS_VIDEO_CLIP) * 100) / 100);
    if (volume !== 100) video.volume = volume;
    if (Object.keys(video).length > 0) appearance.video = video;
  }
  return Object.keys(appearance).length > 0 ? appearance : undefined;
}

export function getCanvasAppearanceItem(value: unknown): CanvasAppearanceItem {
  const appearance = isRecord(value) ? normalizeCanvasAppearance(value.appearance) : undefined;
  return appearance ? { appearance } : {};
}

export function withCanvasAppearance<T extends CanvasAppearanceItem>(
  item: T,
  appearance: unknown,
): T {
  const next = { ...item };
  delete next.appearance;
  const normalized = normalizeCanvasAppearance(appearance);
  return normalized ? { ...next, appearance: normalized } : next;
}

export function hasCanvasAppearanceChanged(left: CanvasAppearanceItem, right: CanvasAppearanceItem) {
  if (left.appearance === right.appearance) return false;
  return (
    JSON.stringify(normalizeCanvasAppearance(left.appearance) ?? {}) !==
    JSON.stringify(normalizeCanvasAppearance(right.appearance) ?? {})
  );
}

export function updateCanvasAppearance(
  current: CanvasAppearance | undefined,
  update: CanvasAppearanceUpdate,
): CanvasAppearance | undefined {
  const next: CanvasAppearance = { ...current };
  if (update.opacity !== undefined) next.opacity = update.opacity;
  if (update.radius !== undefined) {
    next.radius = update.radius;
    delete next.corners;
  }
  if (update.corner) {
    const corners = getCanvasCornerRadii(next);
    corners[update.corner.index] = update.corner.value;
    next.corners = corners;
  }
  if (update.stroke === null) delete next.stroke;
  else if (update.stroke) next.stroke = { ...(current?.stroke ?? DEFAULT_CANVAS_STROKE), ...update.stroke };
  if (update.shadow === null) delete next.shadow;
  else if (update.shadow) next.shadow = { ...(current?.shadow ?? DEFAULT_CANVAS_SHADOW), ...update.shadow };
  if (update.fit !== undefined) next.fit = update.fit;
  if (update.crop === null) delete next.crop;
  else if (update.crop) {
    const crop = { ...(current?.crop ?? EMPTY_CANVAS_CROP), ...update.crop };
    const opposite = { top: "bottom", bottom: "top", left: "right", right: "left" } as const;
    for (const side of CANVAS_CROP_SIDES) {
      if (update.crop[side] === undefined) continue;
      crop[side] = Math.max(0, Math.min(crop[side], 95 - crop[opposite[side]]));
    }
    next.crop = crop;
  }
  if (update.replaceGrade) next.grade = { ...update.replaceGrade };
  if (update.grade === null) delete next.grade;
  else if (update.grade) next.grade = { ...current?.grade, ...update.grade };
  if (update.video === null) delete next.video;
  else if (update.video) {
    const { end, audioEnd, ...rest } = update.video;
    next.video = { ...current?.video, ...rest };
    if (end === null) delete next.video.end;
    else if (end !== undefined) next.video.end = end;
    if (audioEnd === null) delete next.video.audioEnd;
    else if (audioEnd !== undefined) next.video.audioEnd = audioEnd;
  }
  return normalizeCanvasAppearance(next);
}

// Where the full source image sits inside its box, in box pixels.
export function getCanvasImagePlacement(
  box: { width: number; height: number },
  source: { width: number; height: number },
  appearance: CanvasAppearance | undefined,
) {
  const crop = appearance?.crop ?? EMPTY_CANVAS_CROP;
  const visibleX = (100 - crop.left - crop.right) / 100;
  const visibleY = (100 - crop.top - crop.bottom) / 100;
  let width = box.width;
  let height = box.height;
  const fit = appearance?.fit;
  if (fit && source.width > 0 && source.height > 0) {
    const scaleX = box.width / (source.width * visibleX);
    const scaleY = box.height / (source.height * visibleY);
    const scale = fit === "cover" ? Math.max(scaleX, scaleY) : Math.min(scaleX, scaleY);
    width = source.width * visibleX * scale;
    height = source.height * visibleY * scale;
  }
  const x = (box.width - width) / 2;
  const y = (box.height - height) / 2;
  const fullWidth = width / visibleX;
  const fullHeight = height / visibleY;
  return {
    visible: { x, y, width, height },
    image: {
      x: x - (fullWidth * crop.left) / 100,
      y: y - (fullHeight * crop.top) / 100,
      width: fullWidth,
      height: fullHeight,
    },
  };
}

export function getCanvasGradeFilter(grade: CanvasGrade | undefined) {
  if (!grade) return null;
  const value = (field: CanvasGradeField) => (grade[field] ?? 0) / 100;
  const exposure = 2 ** (value("exposure") * 2);
  const brightness = value("brightness") * 0.3;
  const contrast = 1 + value("contrast") * (value("contrast") < 0 ? 0.8 : 1);
  const highlights = value("highlights");
  const shadows = value("shadows");
  const fade = value("fade");
  const curve = Array.from({ length: 33 }, (_, index) => {
    let v = (index / 32) * exposure + brightness;
    v = (v - 0.5) * contrast + 0.5;
    const c = Math.min(1, Math.max(0, v));
    v += shadows * 0.25 * Math.sin(Math.PI * Math.min(1, c * 1.6)) * (1 - c);
    v += highlights * 0.25 * Math.sin(Math.PI * Math.min(1, (1 - c) * 1.6)) * c;
    return Math.min(1, Math.max(0, v));
  });
  // Each wheel pushes one channel toward its hue and the others away.
  const wheel = (name: CanvasGradeWheel) => {
    const x = value(`${name}X`);
    const y = value(`${name}Y`);
    const length = Math.max(1, Math.hypot(x, y));
    const px = x / length;
    const py = y / length;
    return [0, 1, 2].map((channel) => {
      const angle = (channel * 2 * Math.PI) / 3;
      return px * Math.sin(angle) + py * Math.cos(angle);
    });
  };
  const liftHue = wheel("lift");
  const gammaHue = wheel("gamma");
  const gainHue = wheel("gain");
  const curveTable = (channel: CanvasGradeCurveChannel) => {
    const points = grade.curves?.[channel] ?? [[0, 0], [100, 100]];
    const sorted = [...points].sort((a, b) => a[0] - b[0]);
    return Array.from({ length: 33 }, (_, index) => {
      const x = (index / 32) * 100;
      if (x <= sorted[0][0]) return sorted[0][1] / 100;
      for (let pointIndex = 1; pointIndex < sorted.length; pointIndex++) {
        const left = sorted[pointIndex - 1];
        const right = sorted[pointIndex];
        if (x <= right[0]) {
          const span = right[0] - left[0];
          const amount = span > 0 ? (x - left[0]) / span : 0;
          return ((left[1] + (right[1] - left[1]) * amount) / 100);
        }
      }
      return sorted[sorted.length - 1][1] / 100;
    });
  };
  const lumaCurve = curveTable("luma");
  const channelCurves = {
    red: curveTable("red"),
    green: curveTable("green"),
    blue: curveTable("blue"),
  };
  const applyCurve = (table: number[], input: number) =>
    table[Math.round(Math.min(1, Math.max(0, input)) * 32)];
  const channels = [0, 1, 2].map((channel) => {
    const lift = value("lift") * 0.3 + liftHue[channel] * 0.12;
    const gamma = 2 ** -(value("gamma") + gammaHue[channel] * 0.35);
    const gain = 1 + value("gain") * 0.6 + gainHue[channel] * 0.2;
    const channelCurve = channel === 0 ? channelCurves.red : channel === 1 ? channelCurves.green : channelCurves.blue;
    return curve.map((input) => {
      let v = input * gain + lift * (1 - input);
      v = Math.max(0, v) ** gamma;
      v = fade * 0.18 + v * (1 - fade * 0.24);
      v = applyCurve(lumaCurve, v);
      v = applyCurve(channelCurve, v);
      return Math.round(Math.min(1, Math.max(0, v)) * 1000) / 1000;
    });
  });
  const tables = channels.map((values) => values.join(" "));

  const temperature = value("temperature") * 0.25;
  const tint = value("tint") * 0.2;
  const gains = [1 + temperature + tint / 2, 1 - tint, 1 - temperature + tint / 2];
  const saturation = 1 + value("saturation");
  const luma = [0.2126, 0.7152, 0.0722];
  const angle = ((grade.hue ?? 0) * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const hue = [
    [0.213 + cos * 0.787 - sin * 0.213, 0.715 - cos * 0.715 - sin * 0.715, 0.072 - cos * 0.072 + sin * 0.928],
    [0.213 - cos * 0.213 + sin * 0.143, 0.715 + cos * 0.285 + sin * 0.14, 0.072 - cos * 0.072 - sin * 0.283],
    [0.213 - cos * 0.213 - sin * 0.787, 0.715 - cos * 0.715 + sin * 0.715, 0.072 + cos * 0.928 + sin * 0.072],
  ];
  const sat = [0, 1, 2].map((row) =>
    [0, 1, 2].map((col) => luma[col] * (1 - saturation) + (row === col ? saturation : 0)),
  );
  const matrix = [0, 1, 2].flatMap((row) => [
    ...[0, 1, 2].map(
      (col) =>
        Math.round(
          gains[row] * [0, 1, 2].reduce((sum, k) => sum + hue[row][k] * sat[k][col], 0) * 10000,
        ) / 10000,
    ),
    0,
    0,
  ]);
  return { tables, channels, matrix: [...matrix, 0, 0, 0, 1, 0].join(" ") };
}

export function getCanvasCornerRadii(appearance: CanvasAppearance | undefined): CanvasCornerRadii {
  if (appearance?.corners) return [...appearance.corners];
  const radius = appearance?.radius ?? 0;
  return [radius, radius, radius, radius];
}

export function getCanvasRadiusCss(appearance: CanvasAppearance | undefined) {
  if (appearance?.corners) return appearance.corners.map((corner) => `${corner}px`).join(" ");
  return appearance?.radius || undefined;
}

// Scales radii down together when neighbouring corners would overlap.
export function fitCanvasCornerRadii(
  corners: CanvasCornerRadii,
  width: number,
  height: number,
): CanvasCornerRadii {
  const [tl, tr, br, bl] = corners;
  const scale = Math.min(
    1,
    tl + tr > 0 ? width / (tl + tr) : 1,
    bl + br > 0 ? width / (bl + br) : 1,
    tl + bl > 0 ? height / (tl + bl) : 1,
    tr + br > 0 ? height / (tr + br) : 1,
  );
  return corners.map((corner) => corner * scale) as CanvasCornerRadii;
}

export function getCanvasShadowCss(shadow: CanvasShadow) {
  return `${shadow.x}px ${shadow.y}px ${shadow.blur}px ${shadow.color}`;
}

export function getCanvasShadowExtent(appearance: CanvasAppearance | undefined) {
  const shadow = appearance?.shadow;
  if (!shadow) return 0;
  return Math.max(Math.abs(shadow.x), Math.abs(shadow.y)) + shadow.blur * 1.5;
}

export type CanvasShapeGeometry =
  | { kind: "rect"; x: number; y: number; width: number; height: number; radius: number }
  | { kind: "ellipse"; cx: number; cy: number; rx: number; ry: number }
  | { kind: "path"; d: string };

export function getCanvasShapeGeometry(
  kind: string,
  width: number,
  height: number,
  appearance?: CanvasAppearance,
): CanvasShapeGeometry {
  const stroke = appearance?.stroke?.width ?? 0;
  const radius = appearance?.radius ?? 0;
  const corners = appearance?.corners;
  const rect = (x: number, y: number, w: number, h: number): CanvasShapeGeometry => {
    if (corners) {
      const [tl, tr, br, bl] = fitCanvasCornerRadii(corners, w, h);
      const arc = (r: number, ex: number, ey: number) => (r > 0 ? `A${r} ${r} 0 0 1 ${ex} ${ey}` : "");
      return {
        kind: "path",
        d: `M${x + tl} ${y}H${x + w - tr}${arc(tr, x + w, y + tr)}V${y + h - br}${arc(br, x + w - br, y + h)}H${x + bl}${arc(bl, x, y + h - bl)}V${y + tl}${arc(tl, x + tl, y)}Z`,
      };
    }
    return { kind: "rect", x, y, width: w, height: h, radius: Math.min(radius, w / 2, h / 2) };
  };
  if (kind === "Line") {
    const thickness = Math.min(height, Math.max(8, stroke * 2));
    const inset = Math.min(stroke / 2, width / 2, thickness / 2);
    const w = Math.max(0, width - inset * 2);
    const h = Math.max(0, thickness - inset * 2);
    return rect(inset, (height - thickness) / 2 + inset, w, h);
  }
  const inset = Math.min(stroke / 2, width / 2, height / 2);
  const w = Math.max(0, width - inset * 2);
  const h = Math.max(0, height - inset * 2);
  if (kind === "Circle") {
    return { kind: "ellipse", cx: width / 2, cy: height / 2, rx: w / 2, ry: h / 2 };
  }
  if (kind === "Triangle") {
    const points = [
      { x: width / 2, y: inset * 2 },
      { x: width - inset * 1.5, y: height - inset },
      { x: inset * 1.5, y: height - inset },
    ];
    const radii = corners ? [corners[0], corners[2], corners[3]] : [radius, radius, radius];
    return { kind: "path", d: roundedPolygon(points, radii) };
  }
  return rect(inset, inset, w, h);
}

function roundedPolygon(points: { x: number; y: number }[], radii: number[]) {
  const at = (p: { x: number; y: number }) => `${p.x} ${p.y}`;
  if (radii.every((radius) => radius <= 0)) return `M${points.map(at).join("L")}Z`;
  const segments = points.map((point, index) => {
    const radius = radii[index];
    const previous = points[(index + points.length - 1) % points.length];
    const next = points[(index + 1) % points.length];
    const toward = (target: { x: number; y: number }) => {
      const length = Math.hypot(target.x - point.x, target.y - point.y) || 1;
      const distance = Math.min(radius, length / 2);
      return {
        x: point.x + ((target.x - point.x) / length) * distance,
        y: point.y + ((target.y - point.y) / length) * distance,
      };
    };
    return `${index === 0 ? "M" : "L"}${at(toward(previous))}Q${at(point)} ${at(toward(next))}`;
  });
  return `${segments.join("")}Z`;
}
