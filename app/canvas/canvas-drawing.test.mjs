import assert from "node:assert/strict";
import { getCanvasLassoSelection } from "../../lib/canvas-lasso.ts";
import test from "node:test";
import {
  createCanvasDrawing,
  createCanvasCurveDrawing,
  createCanvasPenDrawing,
  snapCanvasPenPoint,
  getCanvasDrawingHandles,
  getCanvasDrawingShapePath,
  moveCanvasDrawingPoint,
  getCanvasNoteTitle,
  normalizeCanvasDrawing,
  normalizeCanvasNote,
  simplifyCanvasPoints,
} from "../../lib/canvas-drawing.ts";

test("simplifies straight runs and keeps corners", () => {
  const points = [
    { x: 0, y: 0 },
    { x: 5, y: 0 },
    { x: 10, y: 0 },
    { x: 10, y: 10 },
  ];
  assert.deepEqual(simplifyCanvasPoints(points, 0.5), [points[0], points[2], points[3]]);
});

test("stores drawings relative to their bounds", () => {
  const drawing = createCanvasDrawing(1, [{ x: 0, y: 0 }, { x: 100, y: 50 }], "#ff0000", 4);
  assert.equal(drawing.width, 104);
  assert.equal(drawing.height, 54);
  assert.equal(drawing.x, 50);
  assert.equal(drawing.y, 25);
  assert.deepEqual(normalizeCanvasDrawing(drawing), drawing);
  assert.match(getCanvasDrawingShapePath({ ...drawing, width: 208 }), /^M3\.99 2L204\.01 52$/);
  assert.equal(normalizeCanvasDrawing({ ...drawing, points: [0, "x"] }), null);
});

test("normalizes notes", () => {
  const note = normalizeCanvasNote({ id: 2, x: 0, y: 0, text: "Hello\nworld", fill: "bad" });
  assert.equal(note.width, 200);
  assert.equal(note.fill, "#fde68a");
  assert.equal(getCanvasNoteTitle(note.text), "Hello");
  assert.equal(getCanvasNoteTitle("  "), "Note");
});

test("joins pen points with straight lines", () => {
  const points = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 50, y: 80 }];
  const shape = createCanvasPenDrawing(3, points, "#ff0000", 4, true);
  assert.deepEqual(normalizeCanvasDrawing(shape), shape);
  assert.equal(getCanvasDrawingShapePath(shape), "M2 2L102 2L52 82Z");
  assert.equal(createCanvasPenDrawing(4, points.slice(0, 2), "#ff0000", 4, true), null);
  assert.equal(createCanvasPenDrawing(4, points, "#ff0000", 4, false).path, "open");
  const curve = createCanvasCurveDrawing(7, [{ x: 0, y: 0 }, { x: 40, y: 30 }, { x: 80, y: 0 }], "#1e3a8a", 2);
  assert.equal(curve.path, "curve");
  assert.deepEqual(normalizeCanvasDrawing(curve), curve);
  assert.match(getCanvasDrawingShapePath(curve), /Q/);
  assert.equal(createCanvasCurveDrawing(8, [{ x: 0, y: 0 }], "#1e3a8a", 2), null);
  const snapped = snapCanvasPenPoint({ x: 0, y: 0 }, { x: 50, y: 3 });
  assert.ok(Math.abs(snapped.y) < 1e-9);
});

test("moves drawing points", () => {
  const shape = createCanvasPenDrawing(5, [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 50, y: 80 }], "#ff0000", 4, true);
  const handles = getCanvasDrawingHandles(shape);
  assert.deepEqual(handles, [0, 1, 2]);
  const moved = moveCanvasDrawingPoint(shape, handles, 2, { x: 0, y: 20 });
  assert.equal(moved.height, shape.height + 20);
  assert.ok(Math.abs(moved.offset.y - 10) < 0.05);
  const brush = createCanvasDrawing(6, Array.from({ length: 40 }, (_, i) => ({ x: i * 10, y: Math.sin(i / 3) * 50 })), "#ff0000", 4, 0);
  const controls = getCanvasDrawingHandles(brush);
  assert.ok(controls.length > 2 && controls.length <= 8);
  const filled = { ...shape, fill: "#00ff00" };
  assert.deepEqual(normalizeCanvasDrawing(filled), filled);
});

test("selects items inside a lasso", () => {
  const loop = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }];
  const targets = [
    { key: "frame", parentKey: null, enclose: true, points: [{ x: 10, y: 10 }, { x: 90, y: 90 }] },
    { key: "child", parentKey: "frame", points: [{ x: 50, y: 50 }] },
    { key: "outside", parentKey: null, points: [{ x: 150, y: 50 }] },
  ];
  assert.deepEqual(getCanvasLassoSelection(loop, targets), ["frame"]);
  const inner = [{ x: 30, y: 30 }, { x: 70, y: 30 }, { x: 70, y: 70 }, { x: 30, y: 70 }];
  assert.deepEqual(getCanvasLassoSelection(inner, targets), ["child"]);
});
