import assert from "node:assert/strict";
import test from "node:test";
import { layoutCanvasItemsMasonry } from "./masonry.ts";

test("packs items with 20px clearances and centers the layout", () => {
  const items = [
    { key: "first", width: 100, height: 100 },
    { key: "second", width: 100, height: 100 },
    { key: "third", width: 100, height: 100 },
    { key: "fourth", width: 100, height: 100 },
  ];
  const placements = layoutCanvasItemsMasonry(items, {
    centerX: 200,
    centerY: 300,
    availableWidth: 400,
    availableHeight: 400,
  });
  const bounds = placements.map(({ key, x, y }) => {
    const { width, height } = items.find((item) => item.key === key);
    return {
      left: x - width / 2,
      right: x + width / 2,
      top: y - height / 2,
      bottom: y + height / 2,
    };
  });
  const left = Math.min(...bounds.map(({ left: itemLeft }) => itemLeft));
  const right = Math.max(...bounds.map(({ right: itemRight }) => itemRight));
  const top = Math.min(...bounds.map(({ top: itemTop }) => itemTop));
  const bottom = Math.max(...bounds.map(({ bottom: itemBottom }) => itemBottom));
  const horizontalGaps = [];
  const verticalGaps = [];

  for (let first = 0; first < bounds.length; first += 1) {
    for (let second = first + 1; second < bounds.length; second += 1) {
      const a = bounds[first];
      const b = bounds[second];
      const horizontalGap = Math.max(b.left - a.right, a.left - b.right);
      const verticalGap = Math.max(b.top - a.bottom, a.top - b.bottom);
      const overlapX = a.left < b.right && b.left < a.right;
      const overlapY = a.top < b.bottom && b.top < a.bottom;

      if (overlapY) {
        assert.ok(horizontalGap >= 20);
        horizontalGaps.push(horizontalGap);
      }
      if (overlapX) {
        assert.ok(verticalGap >= 20);
        verticalGaps.push(verticalGap);
      }
    }
  }

  assert.equal((left + right) / 2, 200);
  assert.equal((top + bottom) / 2, 300);
  assert.equal(right - left, 220);
  assert.equal(bottom - top, 220);
  assert.ok(horizontalGaps.includes(20));
  assert.ok(verticalGaps.includes(20));
});

test("packs mixed aspect ratios without overlap or excess column spacing", () => {
  const items = [
    { key: "portrait", width: 120, height: 240 },
    { key: "landscape", width: 240, height: 120 },
    { key: "square", width: 160, height: 160 },
    { key: "small", width: 100, height: 120 },
  ];
  const placements = layoutCanvasItemsMasonry(items, {
    centerX: 0,
    centerY: 0,
    availableWidth: 600,
    availableHeight: 400,
  });
  const bounds = placements.map(({ key, x, y }) => {
    const { width, height } = items.find((item) => item.key === key);
    return {
      left: x - width / 2,
      right: x + width / 2,
      top: y - height / 2,
      bottom: y + height / 2,
    };
  });

  for (let first = 0; first < bounds.length; first += 1) {
    for (let second = first + 1; second < bounds.length; second += 1) {
      const a = bounds[first];
      const b = bounds[second];
      const separatedHorizontally =
        a.right + 20 <= b.left || b.right + 20 <= a.left;
      const separatedVertically =
        a.bottom + 20 <= b.top || b.bottom + 20 <= a.top;
      assert.ok(separatedHorizontally || separatedVertically);
    }
  }
});
