import assert from "node:assert/strict";
import test from "node:test";
import { getCanvasActivity } from "./agent-activity.ts";

const step = (kind, content = "", title = kind) => ({
  id: kind,
  kind,
  title,
  content,
  status: "running",
  startedAt: 0,
});

test("ignores reading, thinking, plain answers, and questions", () => {
  assert.equal(getCanvasActivity([]), null);
  assert.equal(getCanvasActivity([step("context"), step("thinking", "Move it")]), null);
  assert.equal(
    getCanvasActivity([step("response", '{"message":"Hi","changes":[],"actions":[]}')]),
    null,
  );
  assert.equal(
    getCanvasActivity([
      step("response", '{"message":"Which?","changes":[],"actions":[],"questions":[{"id":"a"}]}'),
    ]),
    null,
  );
  assert.equal(
    getCanvasActivity([
      step("response", JSON.stringify({ message: 'Send "changes": [{ }]', changes: [] })),
    ]),
    null,
  );
});

test("starts when the first canvas edit streams in", () => {
  assert.equal(getCanvasActivity([step("response", '{"message":"Done","changes":[')]), null);
  assert.equal(
    getCanvasActivity([step("response", '{"message":"Done","changes": [\n {"targetKey"')]),
    "Editing the canvas",
  );
  assert.equal(
    getCanvasActivity([step("response", '{"message":"Done","changes":[],"actions":[{')]),
    "Editing the canvas",
  );
});

test("names image tools and previews", () => {
  assert.equal(
    getCanvasActivity([
      step("response", '{"message":"","changes":[],"actions":[{}]}'),
      step("tool", "", "Removing image background"),
    ]),
    "Removing image background",
  );
});
