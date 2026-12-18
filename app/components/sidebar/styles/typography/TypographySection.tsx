"use client";

import { useEffect, useState } from "react";
import type { GoogleFontMetadata } from "@/lib/google-fonts";
import { loadGoogleFontStylesheet } from "../../../google-font-loader";
import { getFontWeights } from "./font-utils";
import NumberField from "../controls/NumberField";
import ColorField from "../controls/ColorField";
import SelectField from "../controls/SelectField";
import SegmentedControl from "../controls/SegmentedControl";
import StyleField from "../controls/StyleField";
import FontFamilyPicker from "./FontFamilyPicker";
import TypographyPreview from "./TypographyPreview";
import StyleSection from "../StyleSection";
import {
  ALIGN_OPTIONS,
  CASE_OPTIONS,
  DECORATION_OPTIONS,
  LEADING_DEFAULTS,
  LEADING_UNITS,
  LEADING_VALUES,
  SIZE_DEFAULTS,
  SIZE_UNITS,
  SIZE_VALUES,
  TEXT_STYLES,
  TRACKING_DEFAULTS,
  TRACKING_UNITS,
  TRACKING_VALUES,
  VERTICAL_ALIGN_OPTIONS,
  WEIGHT_NAMES,
  type Decoration,
  type LeadingUnit,
  type SizeUnit,
  type TextAlign,
  type TextCase,
  type TrackingUnit,
  type VerticalAlign,
} from "./config";

function toOptions(values: (string | number)[]) {
  return values.map((value) => ({ value, label: value }));
}

export default function TypographySection({
  canvasColors,
}: {
  canvasColors: string[];
}) {
  const [selectedFont, setSelectedFont] = useState("Geist");
  const [weights, setWeights] = useState([
    100, 200, 300, 400, 500, 600, 700, 800, 900,
  ]);
  const [weight, setWeight] = useState(400);
  const [color, setColor] = useState("#000000");
  const [size, setSize] = useState(16);
  const [sizeUnit, setSizeUnit] = useState<SizeUnit>("px");
  const [tracking, setTracking] = useState(0);
  const [trackingUnit, setTrackingUnit] = useState<TrackingUnit>("em");
  const [leading, setLeading] = useState(24);
  const [leadingUnit, setLeadingUnit] = useState<LeadingUnit>("px");
  const [align, setAlign] = useState<TextAlign>("left");
  const [decoration, setDecoration] = useState<Decoration>("none");
  const [textCase, setTextCase] = useState<TextCase>("none");
  const [verticalAlign, setVerticalAlign] = useState<VerticalAlign>("top");
  const [opacity, setOpacity] = useState(100);
  const [textStyle, setTextStyle] = useState("Custom");

  // A style name only shows while the settings still match it.
  const activeStyle = TEXT_STYLES.find(
    (style) =>
      style.name === textStyle &&
      sizeUnit === "px" &&
      leadingUnit === "px" &&
      style.size === size &&
      style.leading === leading,
  );

  const applyTextStyle = (name: string) => {
    const style = TEXT_STYLES.find((item) => item.name === name);
    if (!style) return;

    // Use the closest weight the selected font actually has.
    const closest = weights.reduce((best, item) =>
      Math.abs(item - style.weight) < Math.abs(best - style.weight)
        ? item
        : best,
    );

    setTextStyle(name);
    setWeight(closest);
    setSizeUnit("px");
    setSize(style.size);
    setLeadingUnit("px");
    setLeading(style.leading);
  };

  const handleFontSelect = (font: GoogleFontMetadata) => {
    const availableWeights = getFontWeights(font.variants);
    const nextWeight = availableWeights.includes(weight)
      ? weight
      : availableWeights.includes(400)
        ? 400
        : availableWeights[0];

    setSelectedFont(font.family);
    setWeights(availableWeights);
    setWeight(nextWeight);
  };

  useEffect(() => {
    loadGoogleFontStylesheet(selectedFont, weight);
  }, [selectedFont, weight]);

  const previewStyle = {
    fontFamily: `"${selectedFont}", sans-serif`,
    fontWeight: weight,
    fontSize: sizeUnit === "fit" ? "3rem" : `${size}${sizeUnit}`,
    letterSpacing: `${tracking}${trackingUnit}`,
    lineHeight: `${leading}${leadingUnit}`,
    textAlign: align,
    textTransform: textCase,
    textDecorationLine:
      decoration === "underline"
        ? "underline"
        : decoration === "strikethrough"
          ? "line-through"
          : "none",
    fontStyle: decoration === "italic" ? "italic" : "normal",
    color,
    opacity: opacity / 100,
  } as const;

  return (
    <StyleSection title="Typography">
      <TypographyPreview style={previewStyle} verticalAlign={verticalAlign} />

      <StyleField label="Style">
        <div className="w-34">
          <SelectField
            label="Text style"
            value={activeStyle?.name ?? "Custom"}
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
          selectedFont={selectedFont}
          onSelectFont={handleFontSelect}
        />
      </StyleField>

      <StyleField label="Weight">
        <div className="w-34">
          <SelectField
            label="Font weight"
            value={weight}
            options={weights.map((option) => ({
              value: option,
              label: WEIGHT_NAMES[option] ?? option,
            }))}
            onChange={(value) => {
              const next = Number(value);
              setWeight(next);
              loadGoogleFontStylesheet(selectedFont, next);
            }}
          />
        </div>
      </StyleField>

      <StyleField label="Color">
        <ColorField
          label="Font color"
          value={color}
          canvasColors={canvasColors}
          onChange={setColor}
        />
      </StyleField>

      <StyleField label="Opacity">
        <div className="w-34">
          <NumberField
            label="Opacity (%)"
            value={opacity}
            presets={[100, 75, 50, 25, 10]}
            min={0}
            onChange={(value) => setOpacity(Math.min(value, 100))}
          />
        </div>
      </StyleField>

      <StyleField label="Size">
        <div className="flex w-full max-w-34 gap-1">
          <NumberField
            label="Size"
            value={size}
            presets={SIZE_VALUES[sizeUnit]}
            min={0}
            disabled={sizeUnit === "fit"}
            onChange={setSize}
          />
          <SelectField
            label="Size unit"
            value={sizeUnit}
            options={toOptions(SIZE_UNITS)}
            onChange={(value) => {
              const next = value as SizeUnit;
              setSizeUnit(next);
              setSize(SIZE_DEFAULTS[next]);
            }}
          />
        </div>
      </StyleField>

      <StyleField label="Tracking">
        <div className="flex w-full max-w-34 gap-1">
          <NumberField
            label="Tracking"
            value={tracking}
            presets={TRACKING_VALUES[trackingUnit]}
            onChange={setTracking}
          />
          <SelectField
            label="Tracking unit"
            value={trackingUnit}
            options={toOptions(TRACKING_UNITS)}
            onChange={(value) => {
              const next = value as TrackingUnit;
              setTrackingUnit(next);
              setTracking(TRACKING_DEFAULTS[next]);
            }}
          />
        </div>
      </StyleField>

      <StyleField label="Leading">
        <div className="flex w-full max-w-34 gap-1">
          <NumberField
            label="Leading"
            value={leading}
            presets={LEADING_VALUES[leadingUnit]}
            min={0}
            onChange={setLeading}
          />
          <SelectField
            label="Leading unit"
            value={leadingUnit}
            options={toOptions(LEADING_UNITS)}
            onChange={(value) => {
              const next = value as LeadingUnit;
              setLeadingUnit(next);
              setLeading(LEADING_DEFAULTS[next]);
            }}
          />
        </div>
      </StyleField>

      <StyleField label="Align">
        <SegmentedControl
          label="Align"
          value={align}
          options={ALIGN_OPTIONS}
          onChange={setAlign}
        />
      </StyleField>

      <StyleField label="Vertical">
        <SegmentedControl
          label="Vertical align"
          value={verticalAlign}
          options={VERTICAL_ALIGN_OPTIONS}
          onChange={setVerticalAlign}
        />
      </StyleField>

      <StyleField label="Case">
        <SegmentedControl
          label="Case"
          value={textCase}
          options={CASE_OPTIONS}
          onChange={setTextCase}
        />
      </StyleField>

      <StyleField label="Decoration">
        <SegmentedControl
          label="Decoration"
          value={decoration}
          options={DECORATION_OPTIONS}
          onChange={setDecoration}
        />
      </StyleField>

    </StyleSection>
  );
}
