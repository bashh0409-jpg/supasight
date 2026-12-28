import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_CANVAS_TEXT_FONT_SIZE,
  DEFAULT_CANVAS_TEXT_HEIGHT,
  DEFAULT_CANVAS_TEXT_WIDTH,
  DEFAULT_CANVAS_TEXT_TYPOGRAPHY,
  applyCanvasTextTypographyUpdate,
  getCanvasTextCss,
  getCanvasTextSegments,
  getCanvasTextSelectionTypography,
  rebaseCanvasTextRuns,
  getCanvasTextTitle,
  getCanvasTextTypography,
  normalizeCanvasTextTypography,
  normalizeCanvasShapeRecords,
  normalizeCanvasTextShape,
} from "../../lib/canvas-text.ts";

test("normalizes a saved text item and fills missing defaults", () => {
  const shape = normalizeCanvasTextShape({
    id: 4,
    kind: "Text",
    x: 12,
    y: -8,
    text: "Moodboard title",
  });

  assert.deepEqual(shape, {
    id: 4,
    kind: "Text",
    x: 12,
    y: -8,
    text: "Moodboard title",
    width: DEFAULT_CANVAS_TEXT_WIDTH,
    height: DEFAULT_CANVAS_TEXT_HEIGHT,
    fontSize: DEFAULT_CANVAS_TEXT_FONT_SIZE,
  });
});

test("keeps existing shapes and drops invalid text items", () => {
  const shapes = normalizeCanvasShapeRecords([
    { id: 1, kind: "Square", x: 0, y: 0 },
    { id: 2, kind: "Text", x: "nope", y: 10, text: "Broken" },
    { id: 4, kind: "Text", x: 8, y: 8, text: "   " },
    {
      id: 3,
      kind: "Text",
      x: 20,
      y: 30,
      text: "Caption",
      width: 180,
      height: 48,
      fontSize: 20,
    },
  ]);

  assert.equal(shapes.length, 2);
  assert.equal(shapes[0]?.kind, "Square");
  assert.deepEqual(shapes[1], {
    id: 3,
    kind: "Text",
    x: 20,
    y: 30,
    text: "Caption",
    width: 180,
    height: 48,
    fontSize: 20,
  });
});

test("uses the first line of text as a layer title", () => {
  assert.equal(getCanvasTextTitle("  Hello\nworld  "), "Hello world");
  assert.equal(getCanvasTextTitle("   "), "Text");
});

test("keeps saved typography and falls back for invalid values", () => {
  const shape = normalizeCanvasTextShape({
    id: 5,
    kind: "Text",
    x: 0,
    y: 0,
    text: "Styled",
    fontFamily: "Playfair Display",
    fontWeight: 700,
    color: "rgba(255, 0, 0, 0.5)",
    opacity: 80,
    fontSize: 32,
    letterSpacing: 0.05,
    letterSpacingUnit: "em",
    lineHeight: 40,
    lineHeightUnit: "px",
    textAlign: "center",
    verticalAlign: "middle",
    textCase: "uppercase",
    decoration: "italic",
    autoHeight: false,
  });

  assert.deepEqual(getCanvasTextTypography(shape), {
    fontFamily: "Playfair Display",
    fontWeight: 700,
    color: "rgba(255, 0, 0, 0.5)",
    opacity: 80,
    fontSize: 32,
    sizeUnit: "px",
    letterSpacing: 0.05,
    letterSpacingUnit: "em",
    lineHeight: 40,
    lineHeightUnit: "px",
    textAlign: "center",
    verticalAlign: "middle",
    textCase: "uppercase",
    decoration: "italic",
  });
  assert.equal(shape.autoHeight, false);

  const css = getCanvasTextCss(getCanvasTextTypography(shape));
  assert.equal(css.fontStyle, "italic");
  assert.equal(css.lineHeight, "40px");
  assert.equal(css.letterSpacing, "1.6px");

  assert.deepEqual(
    normalizeCanvasTextTypography({
      fontFamily: 'Bad"; color: red',
      color: "url(https://example.com)",
      textAlign: "diagonal",
    }),
    DEFAULT_CANVAS_TEXT_TYPOGRAPHY,
  );
});

test("styles only the selected range and keeps the rest unchanged", () => {
  const base = DEFAULT_CANVAS_TEXT_TYPOGRAPHY;
  const text = "Hello brave world";
  const { typography, runs } = applyCanvasTextTypographyUpdate(
    base,
    text.length,
    [],
    { fontFamily: "Playfair Display" },
    { start: 6, end: 11 },
  );

  assert.deepEqual(typography, base);
  assert.deepEqual(runs, [
    { start: 6, end: 11, style: { fontFamily: "Playfair Display" } },
  ]);
  assert.deepEqual(
    getCanvasTextSegments(typography, text.length, runs).map(
      (segment) => segment.typography.fontFamily,
    ),
    ["Geist", "Playfair Display", "Geist"],
  );
  assert.deepEqual(
    getCanvasTextSelectionTypography(typography, text.length, runs).mixed,
    ["fontFamily"],
  );

  const saved = normalizeCanvasTextShape({
    id: 1,
    kind: "Text",
    x: 0,
    y: 0,
    text,
    runs: [...runs, { start: 2, end: 1, style: { fontWeight: 700 } }],
  });
  assert.deepEqual(saved.runs, runs);

  const whole = applyCanvasTextTypographyUpdate(typography, text.length, runs, {
    fontFamily: "Geist",
  });
  assert.deepEqual(whole.runs, []);
});

test("moves styled ranges when the text is edited", () => {
  const base = DEFAULT_CANVAS_TEXT_TYPOGRAPHY;
  const runs = [{ start: 6, end: 11, style: { fontWeight: 700 } }];

  assert.deepEqual(
    rebaseCanvasTextRuns(base, runs, "Hello brave world", "Oh Hello brave world", 3),
    [{ start: 9, end: 14, style: { fontWeight: 700 } }],
  );
  assert.deepEqual(
    rebaseCanvasTextRuns(base, runs, "Hello brave world", "Hello braver world", 12),
    [{ start: 6, end: 12, style: { fontWeight: 700 } }],
  );
  assert.deepEqual(
    rebaseCanvasTextRuns(base, runs, "Hello brave world", "Hello  world", 6),
    [],
  );
});

test("combines italic, underline, and strikethrough", () => {
  const base = DEFAULT_CANVAS_TEXT_TYPOGRAPHY;
  let state = { typography: base, runs: [] };
  for (const decoration of ["italic", "underline", "strikethrough"]) {
    state = applyCanvasTextTypographyUpdate(state.typography, 10, state.runs, {
      decorationToggle: { decoration, enabled: true },
    });
  }
  assert.equal(state.typography.decoration, "underline strikethrough italic");
  const css = getCanvasTextCss(state.typography);
  assert.equal(css.textDecorationLine, "underline line-through");
  assert.equal(css.fontStyle, "italic");

  const saved = normalizeCanvasTextShape({
    id: 1,
    kind: "Text",
    x: 0,
    y: 0,
    text: "Styled",
    decoration: "italic underline",
  });
  assert.equal(saved.decoration, "underline italic");

  const mixed = applyCanvasTextTypographyUpdate(
    base,
    10,
    [{ start: 0, end: 5, style: { decoration: "italic" } }],
    { decorationToggle: { decoration: "underline", enabled: true } },
  );
  assert.equal(mixed.typography.decoration, "underline");
  assert.deepEqual(mixed.runs, [
    { start: 0, end: 5, style: { decoration: "underline italic" } },
  ]);
});
