import assert from "node:assert/strict";
import { register } from "node:module";
import test from "node:test";

register("./agent-request.test-hooks.mjs", import.meta.url);

const { validateAgentModelResult } = await import("./validation.ts");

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

test("accepts new shapes and drawings", () => {
  const result = validateAgentModelResult(
    {
      message: "Drawn.",
      changes: [
        { targetKey: "new:moon", create: "shape", shape: "Circle", name: "Lighthouse", rationale: "Moon.", x: 40, y: -20, width: 64, height: 64, fill: "#f4e8c1" },
        { targetKey: "new:cliff", create: "drawing", name: "Lighthouse", rationale: "Cliff.", path: "closed", points: [[0, 40], [80, 0], [140, 36], [120, 90], [10, 88]], color: "#3f3f46", fill: "#52525b", strokeWidth: 3 },
        { targetKey: "new:wave", create: "drawing", rationale: "Wave.", path: "curve", points: [[0, 20], [18, 4], [36, 22], [54, 8], [72, 24]], color: "#1e3a8a", strokeWidth: 1.5 },
      ],
    },
    { scope: "canvas", selectedKey: null, items: [], canCreate: true },
  );
  assert.equal(result.changes[0].shape, "Circle");
  assert.equal(result.changes[1].points.length, 5);
  assert.equal(result.changes[1].fill, "#52525b");
  assert.equal(result.changes[1].name, "Lighthouse");
  assert.equal(result.changes[2].path, "curve");
  assert.equal(result.changes[2].points.length, 5);
  assert.throws(
    () =>
      validateAgentModelResult(
        { message: "Drawn.", changes: [{ targetKey: "new:bad", create: "drawing", rationale: "Short.", path: "closed", points: [[0, 0], [10, 10]] }] },
        { scope: "canvas", selectedKey: null, items: [], canCreate: true },
      ),
    /drawing/,
  );
});

test("accepts new frames with text, typography, and auto layout", () => {
  const result = validateAgentModelResult(
    {
      message: "Done.",
      changes: [
        { targetKey: "new:card", create: "frame", name: "Card", rationale: "Hold content.", autoLayout: { direction: "vertical", gap: 8, padding: 16 } },
        { targetKey: "new:title", create: "text", parentKey: "new:card", text: "Hello", rationale: "Title.", typography: { fontSize: 24, fontWeight: 700 } },
      ],
    },
    { scope: "canvas", selectedKey: null, items: [], canCreate: true },
  );
  assert.equal(result.changes[1].parentKey, "new:card");
  assert.equal(result.changes[1].typography.fontWeight, 700);
});

test("rejects creation when the canvas cannot be edited or frames loop", () => {
  const frame = { targetKey: "new:a", create: "frame", rationale: "Add." };
  assert.throws(() => validateAgentModelResult({ message: "Done.", changes: [frame] }, { scope: "canvas", selectedKey: null, items: [] }), /cannot add/);
  assert.throws(
    () =>
      validateAgentModelResult(
        { message: "Done.", changes: [{ ...frame, parentKey: "new:b" }, { ...frame, targetKey: "new:b", parentKey: "new:a" }] },
        { scope: "canvas", selectedKey: null, items: [], canCreate: true },
      ),
    /nested/,
  );
});

test("lets the selected frame take auto layout without moving", () => {
  const frame = { ...image, key: "shape:1", kind: "frame", editable: false, styleEditable: true };
  assert.deepEqual(validate({ targetKey: frame.key, rationale: "Stack.", autoLayout: { gap: 12 } }, frame).changes[0].autoLayout, { gap: 12 });
  assert.throws(() => validate({ targetKey: frame.key, rationale: "Move.", x: 10 }, frame), /cannot move/);
});

test("accepts crop, grade, and video playback changes", () => {
  const video = { ...image, kind: "video", duration: 12, crop: { left: 10 } };
  assert.deepEqual(
    validate({ targetKey: video.key, rationale: "Tighten.", crop: { right: 10 }, grade: { contrast: 20 }, video: { start: 1, end: 8, speed: 1.5, volume: 40 } }, video).changes[0].video,
    { start: 1, end: 8, speed: 1.5, volume: 40 },
  );
  assert.throws(() => validate({ targetKey: video.key, rationale: "Too far.", video: { end: 20 } }, video), /trim/);
  assert.throws(() => validate({ targetKey: image.key, rationale: "Trim.", video: { start: 1 } }), /playback/);
  assert.throws(() => validate({ targetKey: image.key, rationale: "Crop.", crop: { left: 80, right: 20 } }), /crop/);
  assert.equal(
    validate({ targetKey: image.key, rationale: "Crop and fit.", crop: { left: 10, right: 10 }, width: 128, height: 90 }).changes[0].width,
    128,
  );
  assert.equal(validate({ targetKey: image.key, rationale: "Reset.", crop: null, grade: null }).changes[0].grade, null);
  assert.deepEqual(
    validate({
      targetKey: image.key,
      rationale: "Shape the tone.",
      grade: { contrast: 8, curves: { luma: [[100, 90], [0, 10]] } },
    }).changes[0].grade,
    { contrast: 8, curves: { luma: [[0, 10], [100, 90]] } },
  );
  assert.throws(
    () =>
      validate({
        targetKey: image.key,
        rationale: "Bad curve.",
        grade: { curves: { luma: [[0, 0]] } },
      }),
    /color grade/,
  );
});

test("accepts clarification questions and rejects mixed proposals", () => {
  const result = validateAgentModelResult(
    {
      message: "How should I crop this?",
      changes: [],
      actions: [],
      questions: [
        {
          prompt: "How should I crop the selected image?",
          options: [
            { label: "Crop 10% from the left", recommended: true },
            { id: "square", label: "Crop to a centered square" },
          ],
        },
      ],
    },
    { scope: "selection", selectedKey: image.key, items: [image] },
  );
  assert.equal(result.questions?.[0].id, "question-1");
  assert.equal(result.questions?.[0].options[0].recommended, true);
  assert.equal(result.questions?.[0].options[1].id, "square");
  const multiple = validateAgentModelResult(
    {
      message: "Which edits?",
      changes: [],
      actions: [],
      questions: [
        {
          prompt: "Which edits should I make?",
          multiple: true,
          options: [
            { label: "Crop 10% from the left", recommended: true },
            { label: "Increase contrast", recommended: true },
            { label: "Trim the first half second" },
          ],
        },
      ],
    },
    { scope: "selection", selectedKey: image.key, items: [image] },
  );
  assert.equal(multiple.questions?.[0].multiple, true);
  assert.equal(multiple.questions?.[0].options.filter((option) => option.recommended).length, 2);
  assert.throws(
    () =>
      validateAgentModelResult(
        {
          message: "Cropping.",
          changes: [{ targetKey: image.key, rationale: "Crop.", crop: { left: 10 } }],
          questions: result.questions,
        },
        { scope: "selection", selectedKey: image.key, items: [image] },
      ),
    /question/,
  );
  assert.throws(
    () =>
      validateAgentModelResult(
        {
          message: "Choose.",
          changes: [],
          questions: [{ prompt: "Which crop?", options: [{ label: "Left" }] }],
        },
        { scope: "selection", selectedKey: image.key, items: [image] },
      ),
    /clarification/,
  );
});

test("rejects invalid typography", () => {
  const text = { ...image, key: "shape:2", kind: "text" };
  assert.throws(() => validate({ targetKey: text.key, rationale: "Style.", typography: { fontSize: -4 } }, text), /typography/);
  assert.throws(() => validate({ targetKey: image.key, rationale: "Style.", typography: { fontSize: 12 } }), /typography/);
});
