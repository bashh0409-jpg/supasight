import {
  RxLetterCaseCapitalize,
  RxLetterCaseLowercase,
  RxLetterCaseUppercase,
  RxTextAlignCenter,
  RxTextAlignJustify,
  RxTextAlignLeft,
  RxTextAlignRight,
} from "react-icons/rx";
import {
  TbLayoutAlignBottom,
  TbLayoutAlignCenter,
  TbLayoutAlignTop,
} from "react-icons/tb";
import { GoDash } from "react-icons/go";
import {
  PiTextItalic,
  PiTextStrikethrough,
  PiTextUnderline,
} from "react-icons/pi";

export type SizeUnit = "px" | "rem" | "fit";
export type TrackingUnit = "em" | "px";
export type LeadingUnit = "px" | "em" | "%";
export type TextAlign = "left" | "center" | "right" | "justify";
export type Decoration = "none" | "underline" | "strikethrough" | "italic";
export type TextCase = "none" | "uppercase" | "lowercase" | "capitalize";
export type VerticalAlign = "top" | "middle" | "bottom";

export const WEIGHT_NAMES: Record<number, string> = {
  100: "Thin",
  200: "Extralight",
  300: "Light",
  400: "Regular",
  500: "Medium",
  600: "Semibold",
  700: "Bold",
  800: "Extrabold",
  900: "Black",
};

export const SIZE_UNITS: SizeUnit[] = ["px", "rem", "fit"];
export const TRACKING_UNITS: TrackingUnit[] = ["em", "px"];
export const LEADING_UNITS: LeadingUnit[] = ["px", "em", "%"];

export const SIZE_VALUES: Record<SizeUnit, number[]> = {
  px: [12, 14, 16, 18, 20, 24, 32, 40, 48, 64],
  rem: [0.75, 0.875, 1, 1.125, 1.25, 1.5, 2, 2.5, 3, 4],
  fit: [],
};
export const TRACKING_VALUES: Record<TrackingUnit, number[]> = {
  em: [-0.05, -0.025, 0, 0.025, 0.05, 0.1],
  px: [-2, -1, 0, 1, 2, 2.4, 4],
};
export const LEADING_VALUES: Record<LeadingUnit, number[]> = {
  px: [16, 20, 24, 28, 32, 40, 48],
  em: [1, 1.25, 1.5, 1.75, 2],
  "%": [100, 125, 150, 175, 200],
};

export const SIZE_DEFAULTS: Record<SizeUnit, number> = {
  px: 16,
  rem: 1,
  fit: 0,
};
export const TRACKING_DEFAULTS: Record<TrackingUnit, number> = {
  em: 0,
  px: 0,
};
export const LEADING_DEFAULTS: Record<LeadingUnit, number> = {
  px: 24,
  em: 1.5,
  "%": 150,
};

export const ALIGN_OPTIONS = [
  { value: "left", label: "Align left", Icon: RxTextAlignLeft },
  { value: "center", label: "Align center", Icon: RxTextAlignCenter },
  { value: "right", label: "Align right", Icon: RxTextAlignRight },
  { value: "justify", label: "Justify", Icon: RxTextAlignJustify },
] as const;

export const DECORATION_OPTIONS = [
  { value: "none", label: "No decoration", Icon: GoDash },
  { value: "underline", label: "Underline", Icon: PiTextUnderline },
  { value: "strikethrough", label: "Strikethrough", Icon: PiTextStrikethrough },
  { value: "italic", label: "Italic", Icon: PiTextItalic },
] as const;

export const CASE_OPTIONS = [
  { value: "none", label: "Original case", Icon: GoDash },
  { value: "uppercase", label: "Uppercase", Icon: RxLetterCaseUppercase },
  { value: "lowercase", label: "Lowercase", Icon: RxLetterCaseLowercase },
  { value: "capitalize", label: "Capitalize", Icon: RxLetterCaseCapitalize },
] as const;

export const VERTICAL_ALIGN_OPTIONS = [
  { value: "top", label: "Align top", Icon: TbLayoutAlignTop },
  { value: "middle", label: "Align middle", Icon: TbLayoutAlignCenter },
  { value: "bottom", label: "Align bottom", Icon: TbLayoutAlignBottom },
] as const;

export const VERTICAL_JUSTIFY: Record<VerticalAlign, string> = {
  top: "flex-start",
  middle: "center",
  bottom: "flex-end",
};

export const TEXT_STYLES = [
  { name: "Heading", weight: 700, size: 32, leading: 40 },
  { name: "Subheading", weight: 600, size: 20, leading: 28 },
  { name: "Body", weight: 400, size: 16, leading: 24 },
];
