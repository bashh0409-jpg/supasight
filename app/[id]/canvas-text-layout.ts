"use client";

import { loadGoogleFontStylesheet } from "../components/google-font-loader";
import {
  DEFAULT_CANVAS_TEXT_FONT_FAMILY,
  DEFAULT_CANVAS_TEXT_HEIGHT,
  MAX_CANVAS_TEXT_FONT_SIZE,
  MAX_CANVAS_TEXT_SIZE,
  MIN_CANVAS_TEXT_FONT_SIZE,
  MIN_CANVAS_TEXT_HEIGHT,
  MIN_CANVAS_TEXT_WIDTH,
  getCanvasTextCss,
  getCanvasTextSegmentCss,
  getCanvasTextSegments,
  getCanvasTextTypography,
  hasCanvasTextDecoration,
  type CanvasTextRun,
  type CanvasTextShape,
  type CanvasTextTypography,
} from "./canvas-text";

let measurer: HTMLDivElement | null = null;

export function loadCanvasTextFont(typography: CanvasTextTypography) {
  const italic = hasCanvasTextDecoration(typography.decoration, "italic");
  if (typography.fontFamily === DEFAULT_CANVAS_TEXT_FONT_FAMILY) return;
  loadGoogleFontStylesheet(typography.fontFamily, typography.fontWeight);
  if (italic) {
    loadGoogleFontStylesheet(typography.fontFamily, typography.fontWeight, true);
  }
}

export function loadCanvasTextFonts(
  typography: CanvasTextTypography,
  length: number,
  runs: readonly CanvasTextRun[] = [],
) {
  loadCanvasTextFont(typography);
  for (const segment of getCanvasTextSegments(typography, length, runs)) {
    loadCanvasTextFont(segment.typography);
  }
}

export function getCanvasTextBlockCss(
  typography: CanvasTextTypography,
  hasRuns: boolean,
  fontSize = typography.fontSize,
) {
  const css = getCanvasTextCss(typography, fontSize);
  if (!hasRuns) return css;
  // Character styles live on each run so a run can override the layer.
  return {
    ...css,
    color: undefined,
    opacity: 1,
    textDecorationLine: "none" as const,
  };
}

export function applyCanvasTextStyle(
  element: HTMLElement,
  css: Record<string, string | number | undefined>,
) {
  for (const [property, value] of Object.entries(css)) {
    element.style.setProperty(
      property.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`),
      value === undefined ? "" : String(value),
    );
  }
}

export function renderCanvasTextRuns(
  element: HTMLElement,
  typography: CanvasTextTypography,
  text: string,
  runs: readonly CanvasTextRun[] = [],
  fontSize = typography.fontSize,
) {
  if (runs.length === 0) {
    element.replaceChildren(...(text ? [document.createTextNode(text)] : []));
    return;
  }
  element.replaceChildren(
    ...getCanvasTextSegments(typography, text.length, runs).map((segment) => {
      const span = document.createElement("span");
      applyCanvasTextStyle(
        span,
        getCanvasTextSegmentCss(typography, segment.typography, fontSize),
      );
      span.textContent = text.slice(segment.start, segment.end);
      return span;
    }),
  );
}

function getMeasurer() {
  if (measurer?.isConnected) return measurer;
  measurer = document.createElement("div");
  measurer.setAttribute("aria-hidden", "true");
  Object.assign(measurer.style, {
    position: "fixed",
    left: "-100000px",
    top: "0",
    visibility: "hidden",
    pointerEvents: "none",
    margin: "0",
    padding: "0",
    whiteSpace: "pre-wrap",
    overflowWrap: "break-word",
  });
  document.body.append(measurer);
  return measurer;
}

function prepareMeasurer(
  shape: CanvasTextShape,
  text: string,
  typography: CanvasTextTypography,
) {
  const element = getMeasurer();
  const css = getCanvasTextCss(typography);
  Object.assign(element.style, {
    ...css,
    fontWeight: String(css.fontWeight),
    color: "",
    opacity: "1",
    width: `${shape.width}px`,
  });
  const content = text || "Text";
  renderCanvasTextRuns(element, typography, content, text ? shape.runs : []);
  if (content.endsWith("\n")) element.append("\u200b");
  return element;
}

export function measureCanvasTextHeight(
  shape: CanvasTextShape,
  text = shape.text,
) {
  const element = prepareMeasurer(shape, text, getCanvasTextTypography(shape));
  return Math.min(
    MAX_CANVAS_TEXT_SIZE,
    Math.max(
      DEFAULT_CANVAS_TEXT_HEIGHT,
      MIN_CANVAS_TEXT_HEIGHT,
      Math.ceil(element.getBoundingClientRect().height),
    ),
  );
}

export function measureCanvasTextWidth(
  shape: CanvasTextShape,
  text = shape.text,
) {
  const element = prepareMeasurer(shape, text, getCanvasTextTypography(shape));
  element.style.width = "max-content";
  return Math.min(
    MAX_CANVAS_TEXT_SIZE,
    Math.max(MIN_CANVAS_TEXT_WIDTH, Math.ceil(element.getBoundingClientRect().width)),
  );
}

export function getFittedCanvasTextFontSize(
  shape: CanvasTextShape,
  text = shape.text,
) {
  const typography = getCanvasTextTypography(shape);
  const element = prepareMeasurer(shape, text, typography);
  const segments =
    text && shape.runs?.length
      ? getCanvasTextSegments(typography, text.length, shape.runs)
      : [];
  const fits = (fontSize: number) => {
    const css = getCanvasTextCss(typography, fontSize);
    element.style.fontSize = css.fontSize;
    element.style.lineHeight = css.lineHeight;
    element.style.letterSpacing = css.letterSpacing;
    segments.forEach((segment, index) => {
      const span = element.children[index];
      if (span instanceof HTMLElement) {
        applyCanvasTextStyle(
          span,
          getCanvasTextSegmentCss(typography, segment.typography, fontSize),
        );
      }
    });
    return (
      element.getBoundingClientRect().height <= shape.height &&
      element.scrollWidth <= shape.width + 1
    );
  };

  let low = MIN_CANVAS_TEXT_FONT_SIZE;
  let high = Math.min(MAX_CANVAS_TEXT_FONT_SIZE, Math.max(shape.height, 1));
  for (let step = 0; step < 14; step += 1) {
    const middle = (low + high) / 2;
    if (fits(middle)) low = middle;
    else high = middle;
  }
  return Math.floor(low * 10) / 10;
}

export function isCanvasTextAutoHeight(shape: CanvasTextShape) {
  if (getCanvasTextTypography(shape).sizeUnit === "fit") return false;
  if (shape.autoHeight !== undefined) return shape.autoHeight;
  return Math.abs(shape.height - measureCanvasTextHeight(shape)) <= 2;
}
