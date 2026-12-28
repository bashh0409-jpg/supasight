import {
  CANVAS_HSL_BANDS,
  CANVAS_HSL_FIELDS,
  EMPTY_CANVAS_CROP,
  getCanvasGradeFilter,
  getCanvasImagePlacement,
  type CanvasAppearance,
  type CanvasGrade,
} from "./canvas-appearance";

type Size = { width: number; height: number };

export function hasCanvasMediaEdits(appearance: CanvasAppearance | undefined) {
  return Boolean(appearance?.fit || appearance?.crop || appearance?.grade);
}

export function hasCanvasHsl(grade: CanvasGrade | undefined) {
  return Boolean(grade && CANVAS_HSL_FIELDS.some((field) => grade[field]));
}

export function getCanvasVignette(grade: CanvasGrade | undefined) {
  const amount = (grade?.vignette ?? 0) / 100;
  if (!amount) return null;
  // Positive values darken the edges.
  return { channel: amount > 0 ? 0 : 255, alpha: Math.abs(amount) * 0.85, inner: 0.45 };
}

export function getCanvasGrainAlpha(grade: CanvasGrade | undefined) {
  return ((grade?.grain ?? 0) / 100) * 0.35;
}

export const CANVAS_GRAIN_SIZE = 128;
let grainTile: Uint8Array | null = null;
export function getCanvasGrainTile() {
  if (grainTile) return grainTile;
  grainTile = new Uint8Array(CANVAS_GRAIN_SIZE * CANVAS_GRAIN_SIZE);
  let seed = 1234567;
  for (let i = 0; i < grainTile.length; i++) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    grainTile[i] = (seed >> 16) & 255;
  }
  return grainTile;
}

function getHslTable(grade: CanvasGrade) {
  const table = new Float32Array(360 * 3);
  const bands = CANVAS_HSL_BANDS;
  for (let hue = 0; hue < 360; hue++) {
    let index = bands.length - 1;
    while (index > 0 && bands[index].hue > hue) index--;
    const a = bands[index];
    const b = bands[(index + 1) % bands.length];
    const span = (b.hue - a.hue + 360) % 360;
    const t = (hue - a.hue) / span;
    const mix = (channel: "Hue" | "Sat" | "Lum") =>
      ((grade[`${a.id}${channel}`] ?? 0) * (1 - t) + (grade[`${b.id}${channel}`] ?? 0) * t) / 100;
    table[hue * 3] = mix("Hue") * 30;
    table[hue * 3 + 1] = mix("Sat");
    table[hue * 3 + 2] = mix("Lum");
  }
  return table;
}

function applyHsl(pixels: Uint8ClampedArray, grade: CanvasGrade) {
  const table = getHslTable(grade);
  for (let i = 0; i < pixels.length; i += 4) {
    const r = pixels[i] / 255;
    const g = pixels[i + 1] / 255;
    const b = pixels[i + 2] / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const d = max - min;
    if (d < 0.01) continue;
    let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h = (h * 60 + 360) % 360;
    const at = Math.floor(h) * 3;
    const shift = table[at];
    const sat = table[at + 1];
    const lum = table[at + 2];
    if (!shift && !sat && !lum) continue;
    let l = (max + min) / 2;
    let s = d / (1 - Math.abs(2 * l - 1));
    // Leave near-grey pixels mostly untouched.
    const weight = Math.min(1, d * 4);
    h = (h + shift * weight + 360) % 360;
    s = Math.min(1, Math.max(0, s * (1 + sat * weight)));
    l = Math.min(1, Math.max(0, l + lum * weight * 0.25 * (lum > 0 ? 1 - l : l) * 2));
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = l - c / 2;
    const sector = Math.floor(h / 60);
    const rr = sector === 0 || sector === 5 ? c : sector === 1 || sector === 4 ? x : 0;
    const gg = sector === 1 || sector === 2 ? c : sector === 0 || sector === 3 ? x : 0;
    const bb = sector === 3 || sector === 4 ? c : sector === 2 || sector === 5 ? x : 0;
    pixels[i] = (rr + m) * 255;
    pixels[i + 1] = (gg + m) * 255;
    pixels[i + 2] = (bb + m) * 255;
  }
}

export function applyCanvasGrade(pixels: Uint8ClampedArray, grade: CanvasGrade | undefined) {
  const filter = getCanvasGradeFilter(grade);
  if (!filter || !grade) return;
  const m = filter.matrix.split(" ").map(Number);
  const [red, green, blue] = filter.channels.map((table) =>
    Float32Array.from({ length: 256 }, (_, value) => {
      const at = (value / 255) * (table.length - 1);
      const index = Math.min(table.length - 2, Math.floor(at));
      return table[index] + (table[index + 1] - table[index]) * (at - index);
    }),
  );
  for (let i = 0; i < pixels.length; i += 4) {
    const r = red[pixels[i]];
    const g = green[pixels[i + 1]];
    const b = blue[pixels[i + 2]];
    pixels[i] = (m[0] * r + m[1] * g + m[2] * b) * 255;
    pixels[i + 1] = (m[5] * r + m[6] * g + m[7] * b) * 255;
    pixels[i + 2] = (m[10] * r + m[11] * g + m[12] * b) * 255;
  }
  if (hasCanvasHsl(grade)) applyHsl(pixels, grade);
}

function applyCanvasEffects(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  grade: CanvasGrade,
  rect: { x: number; y: number; width: number; height: number },
  grainScale: number,
) {
  const vignette = getCanvasVignette(grade);
  const grain = getCanvasGrainAlpha(grade);
  if (!vignette && !grain) return;
  const tile = getCanvasGrainTile();
  const cx = rect.x + rect.width / 2;
  const cy = rect.y + rect.height / 2;
  const rx = (rect.width / 2) * Math.SQRT2;
  const ry = (rect.height / 2) * Math.SQRT2;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if (pixels[i + 3] === 0) continue;
      if (vignette) {
        const d = Math.hypot((x - cx) / rx, (y - cy) / ry);
        const t = Math.min(1, Math.max(0, (d - vignette.inner) / (1 - vignette.inner))) * vignette.alpha;
        if (t > 0) {
          for (let k = 0; k < 3; k++) pixels[i + k] += (vignette.channel - pixels[i + k]) * t;
        }
      }
      if (grain) {
        const gx = Math.floor(Math.max(0, x - rect.x) / grainScale) % CANVAS_GRAIN_SIZE;
        const gy = Math.floor(Math.max(0, y - rect.y) / grainScale) % CANVAS_GRAIN_SIZE;
        const n = tile[gy * CANVAS_GRAIN_SIZE + gx];
        for (let k = 0; k < 3; k++) {
          const base = pixels[i + k];
          const over = base < 128 ? (2 * base * n) / 255 : 255 - (2 * (255 - base) * (255 - n)) / 255;
          pixels[i + k] = base + (over - base) * grain;
        }
      }
    }
  }
}

// Renders the edited media at the box's aspect ratio, keeping the source resolution.
export function renderCanvasMedia(
  source: CanvasImageSource,
  natural: Size,
  box: Size,
  appearance: CanvasAppearance | undefined,
  scale = 1,
  maxDimension = 8192,
) {
  const crop = appearance?.crop ?? EMPTY_CANVAS_CROP;
  const visibleWidth = natural.width * ((100 - crop.left - crop.right) / 100);
  const visibleHeight = natural.height * ((100 - crop.top - crop.bottom) / 100);
  const density = Math.max(visibleWidth / box.width, visibleHeight / box.height) * scale;
  const limit = Math.min(density, maxDimension / Math.max(box.width, box.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(box.width * limit));
  canvas.height = Math.max(1, Math.round(box.height * limit));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser cannot render the image.");
  const { visible, image } = getCanvasImagePlacement(canvas, natural, appearance);
  context.save();
  context.beginPath();
  context.rect(visible.x, visible.y, visible.width, visible.height);
  context.clip();
  context.drawImage(source, image.x, image.y, image.width, image.height);
  context.restore();
  if (appearance?.grade) {
    const data = context.getImageData(0, 0, canvas.width, canvas.height);
    applyCanvasGrade(data.data, appearance.grade);
    const left = Math.max(0, visible.x);
    const top = Math.max(0, visible.y);
    const area = {
      x: left,
      y: top,
      width: Math.min(canvas.width, visible.x + visible.width) - left,
      height: Math.min(canvas.height, visible.y + visible.height) - top,
    };
    applyCanvasEffects(data.data, canvas.width, canvas.height, appearance.grade, area, Math.max(0.25, canvas.width / box.width));
    context.putImageData(data, 0, 0);
  }
  return canvas;
}
