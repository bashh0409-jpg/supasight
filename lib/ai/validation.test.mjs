import assert from "node:assert/strict";
import test from "node:test";
import { validateAgentModelResult } from "./validation.ts";

const image = {
  key: "image:one",
  name: "Image",
  kind: "image",
  x: 0,
  y: 0,
  width: 160,
  height: 90,
  editable: true,
};

function validate(change, item = image) {
  return validateAgentModelResult(
    { message: "Done.", changes: [change], actions: [] },
    { scope: "selection", selectedKey: item.key, items: [item] },
  );
}

test("accepts media resizing that preserves aspect ratio", () => {
  const result = validate({
    targetKey: image.key,
    rationale: "Fit the canvas.",
    width: 320,
    height: 180,
  });

  assert.equal(result.changes[0].width, 320);
  assert.equal(result.changes[0].height, 180);
});

test("rejects distorted or one-sided media resizing", () => {
  assert.throws(
    () =>
      validate({
        targetKey: image.key,
        rationale: "Stretch the image.",
        width: 320,
        height: 200,
      }),
    /aspect ratio/,
  );
  assert.throws(
    () =>
      validate({
        targetKey: image.key,
        rationale: "Resize the image.",
        width: 320,
      }),
    /aspect ratio/,
  );
});

test("rejects resizing shapes and links", () => {
  for (const kind of ["shape", "link"]) {
    const item = { ...image, kind, key: `${kind}:one` };
    assert.throws(
      () =>
        validate(
          {
            targetKey: item.key,
            rationale: "Resize the item.",
            width: 320,
            height: 180,
          },
          item,
        ),
      /cannot resize/,
    );
  }
});

test("rejects changes to non-editable canvas items", () => {
  const item = { ...image, editable: false };
  assert.throws(
    () =>
      validate(
        { targetKey: item.key, rationale: "Move it.", x: 20 },
        item,
      ),
    /outside the supplied canvas context/,
  );
});

test("accepts changes to any editable item in whole-canvas context", () => {
  const secondImage = { ...image, key: "image:two", name: "Second image" };
  const result = validateAgentModelResult(
    {
      message: "Arranged the canvas.",
      changes: [
        {
          targetKey: secondImage.key,
          rationale: "Give the items even spacing.",
          x: 220,
        },
      ],
    },
    {
      scope: "canvas",
      selectedKey: null,
      items: [image, secondImage],
    },
  );

  assert.equal(result.changes[0].targetKey, secondImage.key);
});

test("accepts a whole-canvas proposal with more than 30 changes", () => {
  const items = Array.from({ length: 31 }, (_, index) => ({
    ...image,
    key: `shape:${index + 1}`,
    kind: "shape",
    x: index * 200,
  }));
  const result = validateAgentModelResult(
    {
      message: "Arranged the canvas.",
      changes: items.map((item) => ({
        targetKey: item.key,
        rationale: "Keep the layout evenly spaced.",
        x: item.x + 20,
      })),
    },
    { scope: "canvas", selectedKey: null, items },
  );

  assert.equal(result.changes.length, 31);
});

test("allows frame resize and fill proposals", () => {
  const frame = {
    ...image,
    key: "shape:1",
    kind: "frame",
  };
  const result = validate(
    {
      targetKey: frame.key,
      rationale: "Adjust the frame.",
      width: 200,
      fill: "#abcdef",
    },
    frame,
  );

  assert.equal(result.changes[0].width, 200);
  assert.equal(result.changes[0].fill, "#abcdef");
});

test("accepts background removal only for the selected image", () => {
  const result = validateAgentModelResult(
    {
      message: "Removing the background.",
      changes: [],
      actions: [{ type: "remove_background", targetKey: image.key }],
    },
    { scope: "selection", selectedKey: image.key, items: [image] },
  );

  assert.deepEqual(result.actions, [
    { type: "remove_background", targetKey: image.key },
  ]);
});

test("explains background removal for non-images without proposing a tool call", () => {
  const video = { ...image, kind: "video" };
  const result = validateAgentModelResult(
    {
      message: "Removing the background.",
      changes: [],
      actions: [{ type: "remove_background", targetKey: video.key }],
    },
    { scope: "selection", selectedKey: video.key, items: [video] },
  );

  assert.match(result.message, /only works on a selected image/);
  assert.deepEqual(result.actions, []);
});
