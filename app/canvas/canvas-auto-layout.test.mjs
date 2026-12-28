import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_CANVAS_AUTO_LAYOUT,
  getCanvasAutoLayoutCss,
  getCanvasAutoLayoutIndex,
  getCanvasFlexChildCss,
  getCanvasFlexRootCss,
  inferCanvasAutoLayoutDirection,
  normalizeCanvasAutoLayout,
  normalizeCanvasAutoLayoutItem,
  reorderCanvasChildren,
} from "../../lib/canvas-auto-layout.ts";

const layout = { ...DEFAULT_CANVAS_AUTO_LAYOUT, direction: "horizontal" };

test("normalizes auto layout and clamps negative spacing", () => {
  const next = normalizeCanvasAutoLayout({ direction: "horizontal", gap: -5, paddingLeft: 12 });
  assert.equal(next.gap, 0);
  assert.equal(next.paddingLeft, 12);
  assert.equal(next.paddingRight, DEFAULT_CANVAS_AUTO_LAYOUT.paddingRight);
  assert.deepEqual(normalizeCanvasAutoLayoutItem({ autoLayout: {}, sizingX: "fill" }, false), {
    sizingX: "fill",
  });
});

test("maps auto layout to CSS flexbox", () => {
  const css = getCanvasAutoLayoutCss({ ...layout, wrap: true, alignX: "end", alignY: "center" });
  assert.equal(css.flexDirection, "row");
  assert.equal(css.flexWrap, "wrap");
  assert.equal(css.justifyContent, "flex-end");
  assert.equal(css.alignItems, "center");
  assert.equal(
    getCanvasFlexRootCss(layout, { width: 100, height: 50, sizingX: "hug", sizingY: "fixed" }).width,
    "max-content",
  );
  const child = getCanvasFlexChildCss(
    layout,
    { sizingX: "fixed", sizingY: "fixed" },
    { width: 10, height: 10, sizingX: "fill", sizingY: "fill", canHugX: false, canHugY: false },
  );
  assert.equal(child.flexGrow, "1");
  assert.equal(child.alignSelf, "stretch");
});

test("finds the drop index and reorders children", () => {
  const slots = [
    { x: 50, y: 50, width: 100, height: 100 },
    { x: 160, y: 50, width: 100, height: 100 },
  ];
  assert.equal(getCanvasAutoLayoutIndex(layout, slots, { x: 10, y: 50 }), 0);
  assert.equal(getCanvasAutoLayoutIndex(layout, slots, { x: 100, y: 50 }), 1);
  assert.equal(getCanvasAutoLayoutIndex(layout, slots, { x: 300, y: 50 }), 2);
  assert.deepEqual(reorderCanvasChildren(["a", "b", "c"], "a", ["b", "c"], 2), ["b", "c", "a"]);
  assert.deepEqual(reorderCanvasChildren(["a", "b", "c"], "c", ["a", "b"], 0), ["c", "a", "b"]);
  assert.equal(inferCanvasAutoLayoutDirection(slots), "horizontal");
});
