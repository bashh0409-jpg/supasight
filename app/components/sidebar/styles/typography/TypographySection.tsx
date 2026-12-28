"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import {
  DEFAULT_CANVAS_TEXT_FONT_FAMILY,
  DEFAULT_CANVAS_TEXT_TYPOGRAPHY,
  getCanvasTextCss,
  getCanvasTextLetterSpacingPx,
  getCanvasTextLineHeightPx,
  type CanvasTextDecorations,
  type CanvasTextRunField,
  type CanvasTextTypography,
  type CanvasTextTypographyUpdate,
} from "@/lib/canvas-text";
import type { GoogleFontMetadata } from "@/lib/google-fonts";
import { loadGoogleFontStylesheet } from "../../../google-font-loader";
import {
  DEFAULT_FONT_WEIGHTS,
  getCachedFontWeights,
  loadFontWeights,
  rememberFontWeights,
} from "./font-utils";
import NumberField from "../controls/NumberField";
import ColorField from "../controls/ColorField";
import SelectField from "../controls/SelectField";
import SegmentedControl from "../controls/SegmentedControl";
import StyleField from "../controls/StyleField";
import DecorationControl from "./DecorationControl";
import FontFamilyPicker from "./FontFamilyPicker";
import TypographyPreview from "./TypographyPreview";
import StyleSection from "../StyleSection";
import {
  ALIGN_OPTIONS,
  CASE_OPTIONS,
  LEADING_UNITS,
  LEADING_VALUES,
  SIZE_UNITS,
  SIZE_VALUES,
  TEXT_STYLES,
  TRACKING_UNITS,
  TRACKING_VALUES,
  VERTICAL_ALIGN_OPTIONS,
  WEIGHT_NAMES,
  type LeadingUnit,
  type SizeUnit,
  type TrackingUnit,
} from "./config";

const ROOT_FONT_SIZE = 16;

function toOptions(values: (string | number)[]) {
  return values.map((value) => ({ value, label: value }));
}

function subscribeToDarkMode(listener: () => void) {
  const query = window.matchMedia("(prefers-color-scheme: dark)");
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}

function getDarkMode() {
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export default function TypographySection({
  canvasColors,
  typography: selectedTypography,
  mixed = [],
  sharedDecorations,
  onUpdateTypography,
  onPreviewTypography,
}: {
  canvasColors: string[];
  typography: CanvasTextTypography | null;
  mixed?: CanvasTextRunField[];
  sharedDecorations?: CanvasTextDecorations;
  onUpdateTypography: (update: CanvasTextTypographyUpdate) => void;
  onPreviewTypography?: (update: CanvasTextTypographyUpdate | null) => void;
}) {
  const [fontPreview, setFontPreview] =
    useState<CanvasTextTypographyUpdate | null>(null);
  const typography = selectedTypography ?? DEFAULT_CANVAS_TEXT_TYPOGRAPHY;
  const disabled = selectedTypography === null;
  const isMixed = (field: CanvasTextRunField) => mixed.includes(field);
  const isDark = useSyncExternalStore(subscribeToDarkMode, getDarkMode, () => false);
  const [loadedWeights, setLoadedWeights] = useState<{
    family: string;
    weights: number[];
  } | null>(null);

  const {
    fontFamily,
    fontWeight,
    fontSize,
    sizeUnit,
    letterSpacing,
    letterSpacingUnit,
    lineHeight,
    lineHeightUnit,
  } = typography;

  const availableWeights =
    (loadedWeights?.family === fontFamily ? loadedWeights.weights : null) ??
    getCachedFontWeights(fontFamily) ??
    DEFAULT_FONT_WEIGHTS;
  const weights = availableWeights.includes(fontWeight)
    ? availableWeights
    : [...availableWeights, fontWeight].sort((a, b) => a - b);

  useEffect(() => {
    if (disabled || fontFamily === DEFAULT_CANVAS_TEXT_FONT_FAMILY) return;
    if (getCachedFontWeights(fontFamily)) return;
    const controller = new AbortController();
    void loadFontWeights(fontFamily, controller.signal)
      .then((next) => {
        if (next && !controller.signal.aborted) {
          setLoadedWeights({ family: fontFamily, weights: next });
        }
      })
      .catch(() => {
        // Keep the default weight list when the catalog is unavailable.
      });
    return () => controller.abort();
  }, [disabled, fontFamily]);

  useEffect(() => {
    if (fontFamily === DEFAULT_CANVAS_TEXT_FONT_FAMILY) return;
    loadGoogleFontStylesheet(fontFamily, fontWeight);
  }, [fontFamily, fontWeight]);

  const activeStyle = TEXT_STYLES.find(
    (style) =>
      sizeUnit === "px" &&
      lineHeightUnit === "px" &&
      style.size === fontSize &&
      style.leading === lineHeight,
  );

  const applyTextStyle = (name: string) => {
    const style = TEXT_STYLES.find((item) => item.name === name);
    if (!style) return;

    // Use the closest weight the selected font actually has.
    const closest = availableWeights.reduce((best, item) =>
      Math.abs(item - style.weight) < Math.abs(best - style.weight)
        ? item
        : best,
    );

    onUpdateTypography({
      fontWeight: closest,
      sizeUnit: "px",
      fontSize: style.size,
      lineHeightUnit: "px",
      lineHeight: style.leading,
    });
  };

  const getFontUpdate = (font: GoogleFontMetadata, nextWeights: number[]) => {
    const nextWeight = nextWeights.includes(fontWeight)
      ? fontWeight
      : nextWeights.includes(400)
        ? 400
        : nextWeights[0];
    return nextWeight === fontWeight
      ? { fontFamily: font.family }
      : { fontFamily: font.family, fontWeight: nextWeight };
  };

  const handleFontSelect = (font: GoogleFontMetadata) => {
    const nextWeights = rememberFontWeights(font);
    setLoadedWeights({ family: font.family, weights: nextWeights });
    onUpdateTypography(getFontUpdate(font, nextWeights));
  };

  const handleFontPreview = (font: GoogleFontMetadata | null) => {
    const update = font ? getFontUpdate(font, rememberFontWeights(font)) : null;
    if (update) {
      loadGoogleFontStylesheet(update.fontFamily, update.fontWeight ?? fontWeight);
    }
    setFontPreview(update);
    onPreviewTypography?.(update);
  };

  const changeTrackingUnit = (next: TrackingUnit) => {
    const pixels = getCanvasTextLetterSpacingPx(typography);
    onUpdateTypography({
      letterSpacingUnit: next,
      letterSpacing: next === "px" ? pixels : pixels / fontSize,
    });
  };

  const changeLeadingUnit = (next: LeadingUnit) => {
    const pixels = getCanvasTextLineHeightPx(typography);
    onUpdateTypography({
      lineHeightUnit: next,
      lineHeight:
        next === "px"
          ? pixels
          : next === "em"
            ? pixels / fontSize
            : (pixels / fontSize) * 100,
    });
  };

  const previewSize = Math.min(fontSize, 48);
  const previewStyle = getCanvasTextCss(
    {
      ...typography,
      ...fontPreview,
      sizeUnit: "fit",
      color: typography.color ?? "#000000",
    },
    sizeUnit === "fit" ? 48 : previewSize,
  );

  return (
    <StyleSection title="Typography">
      <TypographyPreview
        style={previewStyle}
        verticalAlign={typography.verticalAlign}
      />
      {disabled && (
        <p className="w-full hidden text-left text-white/60">
          Select a text layer to edit its typography.
        </p>
      )}

      <fieldset
        disabled={disabled}
        className={`flex w-full min-w-0 flex-col items-center gap-2 ${
          disabled ? "pointer-events-none opacity-50" : ""
        }`}
      >
        <StyleField label="Style">
          <div className="w-34">
            <SelectField
              label="Text style"
              value={
                activeStyle && !isMixed("fontSize") && !isMixed("lineHeight")
                  ? activeStyle.name
                  : "Custom"
              }
              options={toOptions([
                "Custom",
                ...TEXT_STYLES.map((style) => style.name),
              ])}
              onChange={applyTextStyle}
            />
          </div>
        </StyleField>

        <StyleField label="Fonts">
          <FontFamilyPicker
            selectedFont={fontFamily}
            mixed={isMixed("fontFamily")}
            onSelectFont={handleFontSelect}
            onPreviewFont={handleFontPreview}
          />
        </StyleField>

        <StyleField label="Weight">
          <div className="w-34">
            <SelectField
              label="Font weight"
              value={fontWeight}
              mixed={isMixed("fontWeight")}
              options={weights.map((option) => ({
                value: option,
                label: WEIGHT_NAMES[option] ?? option,
              }))}
              onChange={(value) =>
                onUpdateTypography({ fontWeight: Number(value) })
              }
            />
          </div>
        </StyleField>

        <StyleField label="Color">
          <ColorField
            label="Font color"
            value={typography.color ?? (isDark ? "#ffffff" : "#000000")}
            mixed={isMixed("color")}
            canvasColors={canvasColors}
            onChange={(color) => onUpdateTypography({ color })}
          />
        </StyleField>

        <StyleField label="Opacity">
          <div className="w-34">
            <NumberField
              label="Opacity (%)"
              value={typography.opacity}
              mixed={isMixed("opacity")}
              presets={[100, 75, 50, 25, 10]}
              min={0}
              onChange={(value) =>
                onUpdateTypography({ opacity: Math.min(value, 100) })
              }
            />
          </div>
        </StyleField>

        <StyleField label="Size">
          <div className="flex w-full max-w-34 gap-1">
            <NumberField
              label="Size"
              mixed={isMixed("fontSize")}
              value={
                sizeUnit === "rem"
                  ? Number((fontSize / ROOT_FONT_SIZE).toFixed(3))
                  : fontSize
              }
              presets={SIZE_VALUES[sizeUnit]}
              min={sizeUnit === "rem" ? 0.0625 : 1}
              disabled={sizeUnit === "fit"}
              onChange={(value) =>
                onUpdateTypography({
                  fontSize: sizeUnit === "rem" ? value * ROOT_FONT_SIZE : value,
                })
              }
            />
            <SelectField
              label="Size unit"
              value={sizeUnit}
              options={toOptions(SIZE_UNITS)}
              onChange={(value) =>
                onUpdateTypography({ sizeUnit: value as SizeUnit })
              }
            />
          </div>
        </StyleField>

        <StyleField label="Tracking">
          <div className="flex w-full max-w-34 gap-1">
            <NumberField
              label="Tracking"
              value={letterSpacing}
              mixed={isMixed("letterSpacing") || isMixed("letterSpacingUnit")}
              presets={TRACKING_VALUES[letterSpacingUnit]}
              onChange={(value) => onUpdateTypography({ letterSpacing: value })}
            />
            <SelectField
              label="Tracking unit"
              value={letterSpacingUnit}
              options={toOptions(TRACKING_UNITS)}
              onChange={(value) => changeTrackingUnit(value as TrackingUnit)}
            />
          </div>
        </StyleField>

        <StyleField label="Leading">
          <div className="flex w-full max-w-34 gap-1">
            <NumberField
              label="Leading"
              value={lineHeight}
              mixed={isMixed("lineHeight") || isMixed("lineHeightUnit")}
              presets={LEADING_VALUES[lineHeightUnit]}
              min={0}
              onChange={(value) => onUpdateTypography({ lineHeight: value })}
            />
            <SelectField
              label="Leading unit"
              value={lineHeightUnit}
              options={toOptions(LEADING_UNITS)}
              onChange={(value) => changeLeadingUnit(value as LeadingUnit)}
            />
          </div>
        </StyleField>

        <StyleField label="Align">
          <SegmentedControl
            label="Align"
            value={typography.textAlign}
            options={ALIGN_OPTIONS}
            onChange={(textAlign) => onUpdateTypography({ textAlign })}
          />
        </StyleField>

        <StyleField label="Vertical">
          <SegmentedControl
            label="Vertical align"
            value={typography.verticalAlign}
            options={VERTICAL_ALIGN_OPTIONS}
            onChange={(verticalAlign) => onUpdateTypography({ verticalAlign })}
          />
        </StyleField>

        <StyleField label="Case">
          <SegmentedControl
            label="Case"
            value={typography.textCase}
            mixed={isMixed("textCase")}
            options={CASE_OPTIONS}
            onChange={(textCase) => onUpdateTypography({ textCase })}
          />
        </StyleField>

        <StyleField label="Decoration">
          <DecorationControl
            decorations={sharedDecorations ?? typography.decoration}
            mixed={isMixed("decoration")}
            onChange={onUpdateTypography}
          />
        </StyleField>
      </fieldset>
    </StyleSection>
  );
}
