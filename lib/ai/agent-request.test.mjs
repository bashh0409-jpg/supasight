import assert from "node:assert/strict";
import { register } from "node:module";
import test from "node:test";

register("./agent-request.test-hooks.mjs", import.meta.url);

const {
  API_MAX_AGENT_ATTACHMENT_BYTES,
  CLIENT_MAX_AGENT_ATTACHMENT_BYTES,
  parseAgentAttachments,
  parseAgentCanvasContext,
  parseAgentHistory,
} = await import("./agent-request.ts");

const imageKey = "image:00000000-0000-4000-8000-000000000001";

function context(overrides = {}) {
  return {
    scope: "selection",
    selectedKey: imageKey,
    items: [
      {
        key: imageKey,
        name: "Hero",
        kind: "image",
        x: 0,
        y: 0,
        width: 160,
        height: 90,
        editable: true,
      },
    ],
    ...overrides,
  };
}

function imageAttachment(byteLength) {
  return {
    kind: "image",
    name: "photo.png",
    mediaType: "image/png",
    data: Buffer.alloc(byteLength).toString("base64"),
  };
}

test("accepts a valid canvas context", () => {
  const parsed = parseAgentCanvasContext(context());
  assert.equal(parsed?.selectedKey, imageKey);
  assert.equal(parsed?.items.length, 1);
});

test("accepts media crop, grade, and playback context", () => {
  const parsed = parseAgentCanvasContext(
    context({
      items: [
        {
          ...context().items[0],
          kind: "video",
          crop: { left: 10, right: 5, top: 0, bottom: 0 },
          grade: { contrast: 12, redSat: -8 },
          video: { start: 1, end: 6, speed: 1.5, volume: 40 },
          duration: 12,
        },
      ],
    }),
  );
  assert.deepEqual(parsed?.items[0].video, { start: 1, end: 6, speed: 1.5, volume: 40 });
  assert.equal(parsed?.items[0].duration, 12);
  assert.deepEqual(parsed?.items[0].grade, { contrast: 12, redSat: -8 });
});

test("accepts media grade curves in canvas context", () => {
  const parsed = parseAgentCanvasContext(
    context({
      items: [
        {
          ...context().items[0],
          kind: "video",
          grade: {
            contrast: 12,
            curves: {
              luma: [
                [100, 80],
                [0, 20],
              ],
            },
          },
        },
      ],
    }),
  );
  assert.deepEqual(parsed?.items[0].grade, {
    contrast: 12,
    curves: { luma: [[0, 20], [100, 80]] },
  });
  assert.equal(
    parseAgentCanvasContext(
      context({
        items: [
          {
            ...context().items[0],
            grade: { curves: { luma: [[0, 0]] } },
          },
        ],
      }),
    ),
    null,
  );
  assert.equal(
    parseAgentCanvasContext(
      context({
        items: [{ ...context().items[0], video: {} }],
      }),
    ),
    null,
  );
});

test("rejects canvas scope with a selected key", () => {
  assert.equal(
    parseAgentCanvasContext(context({ scope: "canvas" })),
    null,
  );
});

test("rejects history longer than 12 turns", () => {
  const history = Array.from({ length: 13 }, () => ({
    role: "user",
    content: "Hello",
  }));
  assert.equal(parseAgentHistory(history), null);
});

test("keeps the client 4 MB and API 5 MB attachment limits", () => {
  const overClient = [imageAttachment(CLIENT_MAX_AGENT_ATTACHMENT_BYTES + 1)];
  const overApi = [imageAttachment(API_MAX_AGENT_ATTACHMENT_BYTES + 1)];

  assert.equal(
    parseAgentAttachments(overClient, CLIENT_MAX_AGENT_ATTACHMENT_BYTES),
    null,
  );
  assert.equal(
    parseAgentAttachments(overClient, API_MAX_AGENT_ATTACHMENT_BYTES)?.length,
    1,
  );
  assert.equal(
    parseAgentAttachments(overApi, API_MAX_AGENT_ATTACHMENT_BYTES),
    null,
  );
});
