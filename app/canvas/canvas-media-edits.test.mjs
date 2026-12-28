import assert from "node:assert/strict";
import test from "node:test";
import { getCanvasAppearanceItem, getCanvasGradeFilter, getCanvasImagePlacement, updateCanvasAppearance } from "../../lib/canvas-appearance.ts";
import { getCanvasMarqueeSelection } from "../../lib/canvas-lasso.ts";

test("keeps crop and grading within range", () => {
  const appearance = updateCanvasAppearance(undefined, { crop: { left: 80, right: 80 }, grade: { exposure: 500, hue: 0 }, fit: "cover" });
  assert.equal(appearance.crop.left + appearance.crop.right, 95);
  assert.deepEqual(appearance.grade, { exposure: 100 });
  assert.equal(appearance.fit, "cover");
  assert.equal(updateCanvasAppearance(appearance, { crop: null, grade: null, fit: "stretch" }), undefined);
});

test("places cropped and fitted images", () => {
  const cropped = getCanvasImagePlacement({ width: 80, height: 100 }, { width: 100, height: 100 }, { crop: { left: 20, right: 0, top: 0, bottom: 0 } });
  assert.deepEqual(cropped.image, { x: -20, y: 0, width: 100, height: 100 });
  const fit = getCanvasImagePlacement({ width: 200, height: 100 }, { width: 100, height: 100 }, { fit: "contain" });
  assert.deepEqual(fit.visible, { x: 50, y: 0, width: 100, height: 100 });
  assert.equal(getCanvasGradeFilter({ saturation: -100 }).matrix.split(" ").length, 20);
});

test("marquee selects touched items and enclosed frames", () => {
  const box = (key, x, y, size, extra = {}) => ({ key, parentKey: null, points: [{ x, y }, { x: x + size, y: y + size }], ...extra });
  const targets = [box("frame", 0, 0, 100, { enclose: true }), box("child", 10, 10, 20, { parentKey: "frame" }), box("other", 200, 0, 20)];
  assert.deepEqual(getCanvasMarqueeSelection({ x: 20, y: 20 }, { x: 25, y: 25 }, targets), ["child"]);
  assert.deepEqual(getCanvasMarqueeSelection({ x: -5, y: -5 }, { x: 105, y: 105 }, targets), ["frame"]);
});

test("stores HSL, vignette, and grain adjustments", () => {
  const appearance = updateCanvasAppearance(undefined, { grade: { redSat: -50, vignette: 30, grain: -10 } });
  assert.deepEqual(appearance.grade, { vignette: 30, redSat: -50 });
});

test("stores video trim and speed", () => {
  const appearance = updateCanvasAppearance(undefined, { video: { start: 1.234, end: 4, speed: 5 } });
  assert.deepEqual(appearance.video, { start: 1.23, end: 4, speed: 2 });
  assert.equal(updateCanvasAppearance(appearance, { video: { start: 0, end: null, speed: 1 } }), undefined);
});

test("stores audio trim and volume separately from video trim", () => {
  const appearance = updateCanvasAppearance(undefined, { video: { start: 1, audioStart: 2, audioEnd: 3, volume: 40 } });
  assert.deepEqual(appearance.video, { start: 1, audioStart: 2, audioEnd: 3, volume: 40 });
  assert.deepEqual(updateCanvasAppearance(appearance, { video: { audioStart: 0, audioEnd: null, volume: 100 } }).video, { start: 1 });
});

test("keeps every video timeline setting through a saved row", () => {
  const video = { start: 0.5, end: 5, speed: 1.5, audioStart: 1, audioEnd: 4, volume: 0 };
  const appearance = updateCanvasAppearance(undefined, { video });
  const row = JSON.parse(JSON.stringify({ appearance }));
  assert.deepEqual(getCanvasAppearanceItem(row).appearance.video, video);
});
