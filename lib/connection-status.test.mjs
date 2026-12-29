import assert from "node:assert/strict";
import test from "node:test";
import {
  classifyConnection,
  connectionMessage,
  needsSlowConfirmation,
} from "./connection-status.ts";

test("reports offline when the browser or probe cannot reach the network", () => {
  assert.equal(classifyConnection({ online: false }), "offline");
  assert.equal(
    classifyConnection({ online: true, probeFailed: true, probeMs: 40 }),
    "offline",
  );
});

test("reports a slow connection from radio hints, latency, or a timed-out probe", () => {
  assert.equal(
    classifyConnection({ online: true, effectiveType: "2g" }),
    "slow",
  );
  assert.equal(classifyConnection({ online: true, rtt: 600 }), "slow");
  assert.equal(classifyConnection({ online: true, downlink: 0.4 }), "slow");
  assert.equal(classifyConnection({ online: true, probeMs: 2_400 }), "slow");
  assert.equal(
    classifyConnection({ online: true, probeTimedOut: true, probeMs: 8_000 }),
    "slow",
  );
});

test("lets a fast health probe clear a stale slow radio hint", () => {
  assert.equal(
    classifyConnection({
      online: true,
      effectiveType: "3g",
      rtt: 950,
      downlink: 1.15,
      probeMs: 12,
    }),
    "ok",
  );
});

test("keeps a healthy connection quiet", () => {
  assert.equal(
    classifyConnection({
      online: true,
      effectiveType: "4g",
      rtt: 50,
      downlink: 10,
      probeMs: 80,
    }),
    "ok",
  );
  assert.equal(connectionMessage("ok"), null);
  assert.match(connectionMessage("slow") ?? "", /Slow connection/);
});

test("asks for a second slow probe unless the radio already looks slow", () => {
  assert.equal(needsSlowConfirmation({ online: true, probeMs: 2_400 }), true);
  assert.equal(
    needsSlowConfirmation({ online: true, effectiveType: "slow-2g" }),
    false,
  );
});
