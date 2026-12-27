export type ColorFormat = "HEX" | "RGB" | "HSL" | "HSB" | "CSS";
export type RgbaColor = {
  red: number;
  green: number;
  blue: number;
  opacity: number;
};
export type HsvColor = {
  hue: number;
  saturation: number;
  value: number;
};

export const COLOR_FORMATS: ColorFormat[] = ["HEX", "RGB", "HSL", "HSB", "CSS"];

export function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export function parseHex(value: string): RgbaColor | null {
  const match = value.trim().match(/^#?([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i);
  if (!match) return null;

  let digits = match[1];
  if (digits.length === 3 || digits.length === 4) {
    digits = [...digits].map((digit) => `${digit}${digit}`).join("");
  }
  const hasAlpha = digits.length === 8;
  return {
    red: Number.parseInt(digits.slice(0, 2), 16),
    green: Number.parseInt(digits.slice(2, 4), 16),
    blue: Number.parseInt(digits.slice(4, 6), 16),
    opacity: hasAlpha ? Number.parseInt(digits.slice(6, 8), 16) / 255 : 1,
  };
}

function parseAlpha(value: string | undefined) {
  if (value === undefined) return 1;
  const number = Number.parseFloat(value);
  if (!Number.isFinite(number)) return null;
  return clamp(value.endsWith("%") ? number / 100 : number, 0, 1);
}

export function parseRgb(value: string): RgbaColor | null {
  const contents = value.match(/^rgba?\((.*)\)$/i)?.[1] ?? value;
  const channels = contents.split(/[,\s/]+/).filter(Boolean);
  if (channels.length < 3 || channels.length > 4) return null;

  const rgb = channels.slice(0, 3).map((channel) => {
    const number = Number.parseFloat(channel);
    if (!Number.isFinite(number)) return null;
    return clamp(
      Math.round(channel.endsWith("%") ? (number * 255) / 100 : number),
      0,
      255,
    );
  });
  const opacity = parseAlpha(channels[3]);
  if (rgb.some((channel) => channel === null) || opacity === null) return null;
  return {
    red: rgb[0]!,
    green: rgb[1]!,
    blue: rgb[2]!,
    opacity,
  };
}

function parseHue(value: string) {
  const number = Number.parseFloat(value);
  if (!Number.isFinite(number)) return null;
  if (value.endsWith("turn")) return number * 360;
  if (value.endsWith("rad")) return (number * 180) / Math.PI;
  if (value.endsWith("grad")) return number * 0.9;
  return number;
}

function parsePercentage(value: string) {
  const number = Number.parseFloat(value);
  if (!Number.isFinite(number)) return null;
  return clamp(value.endsWith("%") ? number / 100 : number, 0, 1);
}

function hslToRgb(hue: number, saturation: number, lightness: number) {
  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const secondary = chroma * (1 - Math.abs(((hue / 60) % 2) - 1));
  const offset = lightness - chroma / 2;
  const sector = (Math.floor(((hue % 360) + 360) % 360 / 60) % 6);
  const channels: [number, number, number] =
    sector === 0
      ? [chroma, secondary, 0]
      : sector === 1
        ? [secondary, chroma, 0]
        : sector === 2
          ? [0, chroma, secondary]
          : sector === 3
            ? [0, secondary, chroma]
            : sector === 4
              ? [secondary, 0, chroma]
              : [chroma, 0, secondary];

  return channels.map((channel) => Math.round((channel + offset) * 255)) as [
    number,
    number,
    number,
  ];
}

export function parseHsl(value: string): RgbaColor | null {
  const contents = value.match(/^hsla?\((.*)\)$/i)?.[1] ?? value;
  const channels = contents.split(/[,\s/]+/).filter(Boolean);
  if (channels.length < 3 || channels.length > 4) return null;

  const hue = parseHue(channels[0]);
  const saturation = parsePercentage(channels[1]);
  const lightness = parsePercentage(channels[2]);
  const opacity = parseAlpha(channels[3]);
  if (
    hue === null ||
    saturation === null ||
    lightness === null ||
    opacity === null
  ) {
    return null;
  }

  const [red, green, blue] = hslToRgb(hue, saturation, lightness);
  return { red, green, blue, opacity };
}

export function rgbToHsv({ red, green, blue, opacity }: RgbaColor): HsvColor & {
  opacity: number;
} {
  const channels = [red, green, blue].map((channel) => channel / 255);
  const maximum = Math.max(...channels);
  const minimum = Math.min(...channels);
  const difference = maximum - minimum;
  let hue = 0;

  if (difference > 0) {
    if (maximum === channels[0]) {
      hue = 60 * (((channels[1] - channels[2]) / difference) % 6);
    } else if (maximum === channels[1]) {
      hue = 60 * ((channels[2] - channels[0]) / difference + 2);
    } else {
      hue = 60 * ((channels[0] - channels[1]) / difference + 4);
    }
  }

  return {
    hue: (hue + 360) % 360,
    saturation: maximum === 0 ? 0 : (difference / maximum) * 100,
    value: maximum * 100,
    opacity,
  };
}

export function hsvToRgb({ hue, saturation, value, opacity }: HsvColor & {
  opacity: number;
}): RgbaColor {
  const chroma = (value / 100) * (saturation / 100);
  const secondary =
    chroma * (1 - Math.abs(((hue / 60) % 2) - 1));
  const offset = value / 100 - chroma;
  const sector = Math.floor(hue / 60) % 6;
  const channels: [number, number, number] =
    sector === 0
      ? [chroma, secondary, 0]
      : sector === 1
        ? [secondary, chroma, 0]
        : sector === 2
          ? [0, chroma, secondary]
          : sector === 3
            ? [0, secondary, chroma]
            : sector === 4
              ? [secondary, 0, chroma]
              : [chroma, 0, secondary];

  return {
    red: Math.round((channels[0] + offset) * 255),
    green: Math.round((channels[1] + offset) * 255),
    blue: Math.round((channels[2] + offset) * 255),
    opacity,
  };
}

export function parseColorValue(value: string): RgbaColor {
  return (
    parseHex(value) ??
    parseRgb(value) ??
    parseHsl(value) ?? {
      red: 0,
      green: 0,
      blue: 0,
      opacity: 1,
    }
  );
}

function parseCssColor(value: string): RgbaColor | null {
  const parsed =
    parseHex(value) ?? parseRgb(value) ?? parseHsl(value);
  if (parsed) return parsed;
  if (!value.trim() || typeof document === "undefined") return null;

  const probe = document.createElement("span");
  probe.style.color = value.trim();
  if (!probe.style.color) return null;
  document.body.append(probe);
  const resolved = getComputedStyle(probe).color;
  probe.remove();
  return parseRgb(resolved);
}

export function parseColorInput(value: string, format: ColorFormat) {
  if (format === "HEX") return parseHex(value);
  if (format === "RGB") return parseRgb(value);
  if (format === "HSL") return parseHsl(value);
  if (format === "HSB") {
    const contents = value.match(/^hsb\((.*)\)$/i)?.[1] ?? value;
    const channels = contents.split(/[,\s/]+/).filter(Boolean);
    if (channels.length < 3 || channels.length > 4) return null;
    const hue = parseHue(channels[0]);
    const saturation = parsePercentage(channels[1]);
    const brightness = parsePercentage(channels[2]);
    const opacity = parseAlpha(channels[3]);
    if (
      hue === null ||
      saturation === null ||
      brightness === null ||
      opacity === null
    ) {
      return null;
    }
    return hsvToRgb({
      hue,
      saturation: saturation * 100,
      value: brightness * 100,
      opacity,
    });
  }
  return parseCssColor(value);
}

export function toHex(color: RgbaColor, includeOpacity = color.opacity < 1) {
  const digits = [color.red, color.green, color.blue]
    .map((channel) => Math.round(channel).toString(16).padStart(2, "0"))
    .join("");
  const alpha = Math.round(color.opacity * 255)
    .toString(16)
    .padStart(2, "0");
  return `#${digits}${includeOpacity ? alpha : ""}`;
}

export function serializeColor(color: RgbaColor) {
  return color.opacity >= 1
    ? toHex(color, false)
    : `rgba(${color.red}, ${color.green}, ${color.blue}, ${Number(color.opacity.toFixed(3))})`;
}

export function formatColor(color: RgbaColor, format: ColorFormat) {
  const alpha = color.opacity < 1 ? ` / ${Number(color.opacity.toFixed(2))}` : "";
  if (format === "HEX") return toHex(color);
  if (format === "RGB") {
    return color.opacity < 1
      ? `rgba(${color.red}, ${color.green}, ${color.blue}, ${Number(color.opacity.toFixed(2))})`
      : `rgb(${color.red}, ${color.green}, ${color.blue})`;
  }
  if (format === "CSS") {
    return color.opacity < 1
      ? `rgba(${color.red}, ${color.green}, ${color.blue}, ${Number(color.opacity.toFixed(2))})`
      : `rgb(${color.red}, ${color.green}, ${color.blue})`;
  }

  const hsv = rgbToHsv(color);
  if (format === "HSB") {
    return `hsb(${Math.round(hsv.hue)}, ${Math.round(hsv.saturation)}%, ${Math.round(hsv.value)}%${alpha})`;
  }

  const red = color.red / 255;
  const green = color.green / 255;
  const blue = color.blue / 255;
  const maximum = Math.max(red, green, blue);
  const minimum = Math.min(red, green, blue);
  const lightness = (maximum + minimum) / 2;
  const saturation =
    maximum === minimum
      ? 0
      : (maximum - minimum) / (1 - Math.abs(2 * lightness - 1));
  return `hsl(${Math.round(hsv.hue)}, ${Math.round(saturation * 100)}%, ${Math.round(lightness * 100)}%${alpha})`;
}
