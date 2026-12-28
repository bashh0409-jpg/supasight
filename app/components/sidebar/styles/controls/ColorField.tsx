"use client";

import { useId, useRef, useState, type PointerEvent } from "react";
import { ChevronDown, Pipette } from "lucide-react";
import SidebarFlyout from "../../SidebarFlyout";
import {
  clamp,
  COLOR_FORMATS,
  formatColor,
  hsvToRgb,
  parseColorInput,
  parseColorValue,
  parseHex,
  rgbToHsv,
  serializeColor,
  toHex,
  type ColorFormat,
  type HsvColor,
  type RgbaColor,
} from "./color";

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
  mixed = false,
  swatch = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  canvasColors?: string[];
  disabled?: boolean;
  mixed?: boolean;
  swatch?: boolean;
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
      {swatch ? (
        <button
          ref={buttonRef}
          type="button"
          aria-expanded={isOpen}
          aria-controls={flyoutId}
          aria-label={`${label}: ${formatColor(color, "HEX")}`}
          title={label}
          disabled={disabled}
          onClick={() => setIsOpen((open) => !open)}
          className={`flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg outline-none hover:bg-[#555] focus-visible:bg-[#555] ${
            isOpen ? "bg-white/20" : ""
          }`}
        >
          <span
            aria-hidden="true"
            className="h-4 w-4 rounded-full ring-1 ring-white/40"
            style={{ backgroundColor: value }}
          />
        </button>
      ) : (
        <button
          ref={buttonRef}
          type="button"
          aria-expanded={isOpen}
          aria-controls={flyoutId}
          aria-label={`${label}: ${mixed ? "Mixed" : formatColor(color, "HEX")}`}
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
            <span className="truncate">
              {mixed ? "Mixed" : formatColor(color, "HEX")}
            </span>
          </span>
          <ChevronDown size={12} aria-hidden="true" />
        </button>
      )}

      <SidebarFlyout
        anchorRef={buttonRef}
        ariaLabel={label}
        id={flyoutId}
        isOpen={isOpen}
        maxHeight={440}
        placement={swatch ? "above" : "side"}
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
            <span className="w-12 hidden text-[9px] font-semibold text-white/50">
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
            <span className="w-12 hidden text-[9px] font-semibold text-white/50">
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
