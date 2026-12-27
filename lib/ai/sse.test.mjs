import assert from "node:assert/strict";
import test from "node:test";
import { readSseEvents } from "./sse.ts";

function streamFromChunks(chunks) {
  return new ReadableStream({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(new TextEncoder().encode(chunk));
      }
      controller.close();
    },
  });
}

test("parses SSE events split across chunks and ignores keep-alive comments", async () => {
  const body = streamFromChunks([
    ": OPENROUTER PROCESSING\r\n",
    'event: step.delta\r\ndata: {"event_type":"step.delta",\r\n',
    'data: "delta":{"type":"text","text":"hello"}}\r\n\r\n',
    "data: [DONE]\n\n",
  ]);
  const events = [];
  for await (const event of readSseEvents(body, new AbortController().signal)) {
    events.push(event);
  }

  assert.deepEqual(events, [
    {
      type: "step.delta",
      data: {
        event_type: "step.delta",
        delta: { type: "text", text: "hello" },
      },
    },
    { type: "done", data: null },
  ]);
});

test("rejects malformed provider event data", async () => {
  const body = streamFromChunks(["data: not-json\n\n"]);
  await assert.rejects(async () => {
    for await (const event of readSseEvents(body, new AbortController().signal)) {
      void event;
    }
  }, /invalid event stream/);
});
