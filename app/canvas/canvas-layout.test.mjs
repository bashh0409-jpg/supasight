import assert from "node:assert/strict";
import test from "node:test";
import {
  alignCanvasLayers,
  flipCanvasLayers,
  getCanvasLayerClipPath,
  getCanvasLayerPosition,
  getCanvasLayerRotation,
  normalizeCanvasLayerTransform,
  normalizeCanvasRotation,
  resizeCanvasFrame,
  rotateCanvasLayersBy,
  setCanvasLayerPosition,
  setCanvasLayerRotation,
  updateCanvasLayerConstraints,
} from "../../lib/canvas-layout.ts";

function layer(key, overrides = {}) {
  return {
    key,
    parentKey: null,
    x: 0,
    y: 0,
    width: 100,
    height: 50,
    resizable: true,
    isFrame: false,
    rotation: 0,
    flipX: false,
    flipY: false,
    constraintX: "start",
    constraintY: "start",
    ...overrides,
  };
}

const frame = layer("frame", { x: 200, y: 200, width: 400, height: 400, isFrame: true });
const child = layer("child", { parentKey: "frame", x: 100, y: 75 });
const find = (layers, key) => layers.find((item) => item.key === key);

test("normalizes rotation and drops default transform values", () => {
  assert.equal(normalizeCanvasRotation(270), -90);
  assert.equal(normalizeCanvasRotation(-180), 180);
  assert.deepEqual(
    normalizeCanvasLayerTransform({ rotation: 360, flipX: false, constraintX: "start", constraintY: "end" }),
    { constraintY: "end" },
  );
});

test("reads and writes position relative to the parent", () => {
  const layers = [frame, child];
  assert.deepEqual(getCanvasLayerPosition(layers, "child"), { x: 50, y: 50 });
  const moved = setCanvasLayerPosition(layers, ["child"], "x", 10);
  assert.deepEqual(getCanvasLayerPosition(moved, "child"), { x: 10, y: 50 });
  assert.equal(find(moved, "child").x, 60);
});

test("moving a frame carries its children", () => {
  const moved = setCanvasLayerPosition([frame, child], ["frame"], "y", 100);
  assert.equal(find(moved, "frame").y, 300);
  assert.equal(find(moved, "child").y, 175);
});

test("aligns one layer to its parent and several to their shared bounds", () => {
  const aligned = alignCanvasLayers([frame, child], ["child"], "right");
  assert.equal(find(aligned, "child").x, 350);

  const a = layer("a", { x: 0, y: 0 });
  const b = layer("b", { x: 200, y: 100 });
  const group = alignCanvasLayers([a, b], ["a", "b"], "top");
  assert.equal(find(group, "b").y, 0);
  assert.equal(find(alignCanvasLayers([a], ["a"], "left"), "a").x, 0);
});

test("rotation and flips carry frame children", () => {
  const rotated = setCanvasLayerRotation([frame, child], ["frame"], 90);
  assert.equal(find(rotated, "child").x, 325);
  assert.equal(find(rotated, "child").y, 100);
  assert.equal(find(rotated, "child").rotation, 90);
  assert.equal(getCanvasLayerRotation(rotated, "child"), 0);
  assert.deepEqual(getCanvasLayerPosition(rotated, "child"), { x: 50, y: 50 });

  const flipped = flipCanvasLayers([frame, child], ["frame"], "x");
  assert.equal(find(flipped, "child").x, 300);
  assert.equal(find(flipped, "child").flipX, true);
  assert.deepEqual(getCanvasLayerPosition(flipped, "child"), { x: 50, y: 50 });
});

test("applies constraints when a frame is resized", () => {
  const resize = (constraintX, overrides = {}) =>
    find(
      resizeCanvasFrame(
        [frame, { ...child, constraintX, ...overrides }],
        "frame",
        { x: 300, y: 200, width: 600, height: 400 },
      ),
      "child",
    );
  assert.equal(resize("start").x, 100);
  assert.equal(resize("end").x, 300);
  assert.equal(resize("center").x, 200);
  assert.equal(resize("stretch").width, 300);
  assert.equal(resize("scale").width, 150);
  assert.equal(resize("scale", { resizable: false }).width, 100);
  assert.equal(resize("scale", { resizable: false }).x, 150);
});

test("only constrained layers inside a frame accept constraints", () => {
  const free = layer("free");
  const next = updateCanvasLayerConstraints([frame, child, free], ["child", "free"], {
    constraintX: "end",
  });
  assert.equal(find(next, "child").constraintX, "end");
  assert.equal(find(next, "free").constraintX, "start");
});

test("clips a rotated layer in its local space", () => {
  const clip = getCanvasLayerClipPath(
    { ...child, rotation: 45 },
    [frame],
    { width: 100, height: 50 },
  );
  assert.match(clip, /^polygon\(/);
});

test("rotates each selected layer by a relative amount", () => {
  const next = rotateCanvasLayersBy(
    [layer("a", { rotation: 10 }), layer("b", { rotation: 135 })],
    ["a", "b"],
    90,
  );
  assert.equal(find(next, "a").rotation, 100);
  assert.equal(find(next, "b").rotation, -135);
});
