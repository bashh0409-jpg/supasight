import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_CANVAS_SHADOW,
  DEFAULT_CANVAS_STROKE,
  getCanvasGradeFilter,
  getCanvasShapeGeometry,
  hasCanvasAppearanceChanged,
  normalizeCanvasAppearance,
  updateCanvasAppearance,
  withCanvasAppearance,
} from "../../lib/canvas-appearance.ts";

test("drops default and invalid appearance values", () => {
  assert.equal(normalizeCanvasAppearance({ opacity: 100, radius: 0 }), undefined);
  assert.deepEqual(normalizeCanvasAppearance({ opacity: -5, radius: 8 }), { opacity: 0, radius: 8 });
  assert.deepEqual(
    normalizeCanvasAppearance({ stroke: { color: "url(x)", width: 2 } }),
    { stroke: { color: DEFAULT_CANVAS_STROKE.color, width: 2 } },
  );
});

test("adds, edits, and removes strokes and shadows", () => {
  let appearance = updateCanvasAppearance(undefined, { stroke: {} });
  appearance = updateCanvasAppearance(appearance, { shadow: { y: -6 } });
  assert.deepEqual(appearance, {
    stroke: DEFAULT_CANVAS_STROKE,
    shadow: { ...DEFAULT_CANVAS_SHADOW, y: -6 },
  });
  appearance = updateCanvasAppearance(appearance, { stroke: null, shadow: null });
  assert.equal(appearance, undefined);
  const item = withCanvasAppearance({ id: 1, appearance: { radius: 4 } }, appearance);
  assert.deepEqual(item, { id: 1 });
  assert.equal(hasCanvasAppearanceChanged(item, { appearance: { radius: 4 } }), true);
});

test("stores and resets individual corner radii", () => {
  let appearance = updateCanvasAppearance({ radius: 8 }, { corner: { index: 1, value: 0 } });
  assert.deepEqual(appearance, { corners: [8, 0, 8, 8] });
  assert.equal(getCanvasShapeGeometry("Square", 100, 100, appearance).kind, "path");
  assert.deepEqual(updateCanvasAppearance(appearance, { corner: { index: 1, value: 8 } }), { radius: 8 });
  appearance = updateCanvasAppearance(appearance, { radius: 4 });
  assert.deepEqual(appearance, { radius: 4 });
});

test("stores and applies editable color curves", () => {
  const normalized = normalizeCanvasAppearance({
    grade: {
      curves: {
        luma: [[100, 80], [0, 20], [50, 60]],
        red: [[0, 20], [100, 100]],
      },
    },
  });
  assert.deepEqual(normalized?.grade?.curves, {
    luma: [[0, 20], [50, 60], [100, 80]],
    red: [[0, 20], [100, 100]],
  });
  const filter = getCanvasGradeFilter(normalized.grade);
  assert.equal(filter.channels[0][16] !== filter.channels[1][16], true);
});

test("keeps stroked shapes inside their bounds", () => {
  assert.deepEqual(
    getCanvasShapeGeometry("Square", 100, 50, { radius: 80, stroke: { color: "#000", width: 10 } }),
    { kind: "rect", x: 5, y: 5, width: 90, height: 40, radius: 20 },
  );
  assert.equal(getCanvasShapeGeometry("Circle", 100, 50).rx, 50);
  assert.match(getCanvasShapeGeometry("Triangle", 100, 100, { radius: 10 }).d, /Q/);
});
