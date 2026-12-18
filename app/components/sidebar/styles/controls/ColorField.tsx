"use client";

import { useId, useRef, useState, type PointerEvent } from "react";
import { ChevronDown, Pipette } from "lucide-react";
import SidebarFlyout from "../../SidebarFlyout";

type ColorFormat = "HEX" | "RGB" | "HSL" | "HSB" | "CSS";
type RgbaColor = {
  red: number;
  green: number;
  blue: number;
  opacity: number;
};
type HsvColor = {
  hue: number;
  saturation: number;
  value: number;
};

const COLOR_FORMATS: ColorFormat[] = ["HEX", "RGB", "HSL", "HSB", "CSS"];

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function parseHex(value: string): RgbaColor | null {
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

function parseRgb(value: string): RgbaColor | null {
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

function parseHsl(value: string): RgbaColor | null {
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

function rgbToHsv({ red, green, blue, opacity }: RgbaColor): HsvColor & {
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

function hsvToRgb({ hue, saturation, value, opacity }: HsvColor & {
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

function parseColorValue(value: string): RgbaColor {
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

function parseColorInput(value: string, format: ColorFormat) {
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

function toHex(color: RgbaColor, includeOpacity = color.opacity < 1) {
  const digits = [color.red, color.green, color.blue]
    .map((channel) => Math.round(channel).toString(16).padStart(2, "0"))
    .join("");
  const alpha = Math.round(color.opacity * 255)
    .toString(16)
    .padStart(2, "0");
  return `#${digits}${includeOpacity ? alpha : ""}`;
}

function serializeColor(color: RgbaColor) {
  return color.opacity >= 1
    ? toHex(color, false)
    : `rgba(${color.red}, ${color.green}, ${color.blue}, ${Number(color.opacity.toFixed(3))})`;
}

function formatColor(color: RgbaColor, format: ColorFormat) {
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

type EyeDropperApi = {
  open: () => Promise<{ sRGBHex: string }>;
};

type WindowWithEyeDropper = Window & {
  EyeDropper?: new () => EyeDropperApi;
};

export default function ColorField({
  label,
  value,
  onChange,
  canvasColors = [],
  disabled = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  canvasColors?: string[];
  disabled?: boolean;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [format, setFormat] = useState<ColorFormat>("HEX");
  const [inputDraft, setInputDraft] = useState("");
  const [isEditingInput, setIsEditingInput] = useState(false);
  const [pickerError, setPickerError] = useState<string | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const id = useId();
  const flyoutId = `color-picker-${id.replaceAll(":", "")}`;
  const color = parseColorValue(value);
  const hsv = rgbToHsv(color);
  const pickerColors = Array.from(
    new Map(
      canvasColors
        .map((canvasColor) => [canvasColor.toLowerCase(), canvasColor] as const)
    ).values(),
  );

  const updateColor = (next: RgbaColor) => {
    onChange(serializeColor(next));
  };

  const updatePickerColor = (
    update: Partial<HsvColor> & { opacity?: number },
  ) => {
    updateColor(
      hsvToRgb({
        ...hsv,
        ...update,
        opacity: update.opacity ?? color.opacity,
      }),
    );
  };

  const updateSaturationAndValue = (event: PointerEvent<HTMLDivElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    const saturation = clamp(
      ((event.clientX - bounds.left) / bounds.width) * 100,
      0,
      100,
    );
    const brightness = clamp(
      (1 - (event.clientY - bounds.top) / bounds.height) * 100,
      0,
      100,
    );
    updatePickerColor({ saturation, value: brightness });
  };

  const pickFromScreen = async () => {
    setPickerError(null);
    const EyeDropper = (window as WindowWithEyeDropper).EyeDropper;
    if (!EyeDropper) {
      setPickerError("The eyedropper is not supported in this browser.");
      return;
    }

    try {
      const result = await new EyeDropper().open();
      const sampledColor = parseHex(result.sRGBHex);
      if (sampledColor) updateColor(sampledColor);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      console.error("Could not sample a screen color:", error);
      setPickerError("Could not sample a color from the screen.");
    }
  };

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={isOpen}
        aria-controls={flyoutId}
        aria-label={`${label}: ${formatColor(color, "HEX")}`}
        disabled={disabled}
        onClick={() => setIsOpen((open) => !open)}
        className="flex h-6 w-34 items-center justify-between gap-1 rounded bg-white/10 p-1 font-semibold uppercase text-white outline-none transition-colors duration-200 hover:bg-white/20 focus-visible:bg-white/20 disabled:cursor-default disabled:opacity-50"
      >
        <span className="flex min-w-0 items-center gap-1">
          <span
            aria-hidden="true"
            className="aspect-square h-4 rounded-xs"
            style={{ backgroundColor: value }}
          />
          <span className="truncate">{formatColor(color, "HEX")}</span>
        </span>
        <ChevronDown size={12} aria-hidden="true" />
      </button>

      <SidebarFlyout
        anchorRef={buttonRef}
        ariaLabel={label}
        id={flyoutId}
        isOpen={isOpen}
        maxHeight={440}
        onClose={() => setIsOpen(false)}
      >
        <div className="flex h-full min-h-0 flex-col gap-2 p-2">
          <div
            role="slider"
            aria-label={`${label} saturation and brightness`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(hsv.saturation)}
            aria-valuetext={`${Math.round(hsv.saturation)}% saturation, ${Math.round(hsv.value)}% brightness`}
            tabIndex={0}
            onKeyDown={(event) => {
              const step = event.shiftKey ? 10 : 1;
              if (event.key === "ArrowLeft") {
                event.preventDefault();
                updatePickerColor({
                  saturation: clamp(hsv.saturation - step, 0, 100),
                });
              } else if (event.key === "ArrowRight") {
                event.preventDefault();
                updatePickerColor({
                  saturation: clamp(hsv.saturation + step, 0, 100),
                });
              } else if (event.key === "ArrowUp") {
                event.preventDefault();
                updatePickerColor({ value: clamp(hsv.value + step, 0, 100) });
              } else if (event.key === "ArrowDown") {
                event.preventDefault();
                updatePickerColor({ value: clamp(hsv.value - step, 0, 100) });
              }
            }}
            onPointerDown={(event) => {
              event.currentTarget.setPointerCapture(event.pointerId);
              updateSaturationAndValue(event);
            }}
            onPointerMove={(event) => {
              if (event.currentTarget.hasPointerCapture(event.pointerId)) {
                updateSaturationAndValue(event);
              }
            }}
            className="relative h-32 shrink-0 touch-none rounded outline-none focus-visible:ring-2 focus-visible:ring-white"
            style={{
              backgroundColor: `hsl(${hsv.hue} 100% 50%)`,
              backgroundImage:
                "linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, transparent)",
            }}
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow"
              style={{
                left: `${hsv.saturation}%`,
                top: `${100 - hsv.value}%`,
              }}
            />
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <label className="relative h-7 min-w-0 flex-1">
              <span className="sr-only">Color format</span>
              <select
                aria-label="Color format"
                value={format}
                onChange={(event) => {
                  const nextFormat = COLOR_FORMATS.find(
                    (colorFormat) => colorFormat === event.target.value,
                  );
                  if (!nextFormat) return;
                  setFormat(nextFormat);
                  setIsEditingInput(false);
                }}
                className="h-full w-full cursor-pointer appearance-none rounded bg-white/10 pl-2 pr-6 text-[10px] font-semibold text-white outline-none hover:bg-white/20"
              >
                {COLOR_FORMATS.map((colorFormat) => (
                  <option
                    key={colorFormat}
                    value={colorFormat}
                    className="bg-[#333]"
                  >
                    {colorFormat}
                  </option>
                ))}
              </select>
              <ChevronDown
                aria-hidden="true"
                size={12}
                className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-white/60"
              />
            </label>
            <input
              type="text"
              aria-label={`${label} ${format} value`}
              value={
                isEditingInput ? inputDraft : formatColor(color, format)
              }
              onFocus={() => {
                setInputDraft(formatColor(color, format));
                setIsEditingInput(true);
              }}
              onChange={(event) => {
                const draft = event.target.value;
                setInputDraft(draft);
                const parsed = parseColorInput(draft, format);
                if (parsed) updateColor(parsed);
              }}
              onBlur={() => setIsEditingInput(false)}
              onKeyDown={(event) => {
                if (event.key === "Enter") event.currentTarget.blur();
              }}
              className="h-7 min-w-0 flex-[2] rounded bg-white/10 px-2  text-xs tracking- uppercase font-semibold text-white outline-none focus:bg-white/20"
            />
            <button
              type="button"
              aria-label="Pick a color from the screen"
              title="Pick a color from the screen"
              onClick={() => void pickFromScreen()}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded bg-white/10 text-white transition-colors hover:bg-white/20"
            >
              <Pipette aria-hidden="true" size={14} />
            </button>
          </div>
          <label className="flex shrink-0 items-center gap-2">
            <span className="w-12 text-[9px] font-semibold text-white/50">
              HUE
            </span>
            <input
              type="range"
              aria-label={`${label} hue`}
              min={0}
              max={359}
              value={hsv.hue}
              onChange={(event) =>
                updatePickerColor({ hue: Number(event.target.value) })
              }
              className="h-3 min-w-0 flex-1 cursor-pointer appearance-none rounded-full"
              style={{
                background:
                  "linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)",
              }}
            />
          </label>
          <label className="flex shrink-0 items-center gap-2">
            <span className="w-12 text-[9px] font-semibold text-white/50">
              OPACITY
            </span>
            <input
              type="range"
              aria-label={`${label} opacity`}
              min={0}
              max={100}
              value={Math.round(color.opacity * 100)}
              onChange={(event) =>
                updatePickerColor({
                  opacity: Number(event.target.value) / 100,
                })
              }
              className="h-3 min-w-0 flex-1 cursor-pointer appearance-none rounded-full"
              style={{
                backgroundImage: `linear-gradient(to right, transparent, ${toHex(
                  { ...color, opacity: 1 },
                  false,
                )}), repeating-conic-gradient(#888 0% 25%, #fff 0% 50%)`,
                backgroundSize: "100% 100%, 8px 8px",
              }}
            />
          
          </label>
          {pickerError && (
            <p role="status" className="text-[9px] font-semibold text-amber-200">
              {pickerError}
            </p>
          )}
          <div
            role="group"
            aria-label={`${label} colors used on the canvas`}
            className="grid min-h-0 flex-1 px-1 grid-cols-12 content-start gap-1 overflow-y-auto border-t border-white/10 pt-2"
          >
            {pickerColors.length === 0 ? (
              <p className="col-span-full py-2 text-center text-[10px] font-semibold text-white">
                No colors on the canvas yet.
              </p>
            ) : (
              pickerColors.map((canvasColor) => {
                const swatch = parseColorValue(canvasColor);
                return (
                  <button
                    key={canvasColor.toLowerCase()}
                    type="button"
                    aria-label={`Use canvas color ${canvasColor}`}
                    aria-pressed={
                      toHex(swatch) === toHex(color)
                    }
                    title={canvasColor}
                    onClick={() => updateColor(swatch)}
                    className={`aspect-square w-full rounded-xs outline-none transition-transform hover:scale-110 focus-visible:ring-2 focus-visible:ring-white ${
                      toHex(swatch) === toHex(color)
                        ? ""
                        : ""
                    }`}
                    style={{ backgroundColor: canvasColor }}
                  />
                );
              })
            )}
          </div>
        </div>
      </SidebarFlyout>
    </>
  );
}
