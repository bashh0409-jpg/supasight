import assert from "node:assert/strict";
import test from "node:test";
import {
  creditsFromUsage,
  estimateAgentCredits,
  readTokenUsage,
  settleAgentCredits,
} from "./credits.ts";

test("charges at least one credit and rounds model cost up", () => {
  assert.equal(creditsFromUsage("qwen:qwen4-35b-a3b", 1000, 1000), 1);
  assert.equal(creditsFromUsage("anthropic:claude-sonnet-5-6", 1_000_000, 0), 200);
});

test("estimates a reservation before the provider returns usage", () => {
  assert.ok(estimateAgentCredits("qwen:qwen4-35b-a3b", 1) >= 1);
  assert.ok(
    estimateAgentCredits("google:gemini-4-neon", 2) >
      estimateAgentCredits("qwen:qwen4-35b-a3b", 2),
  );
});

test("reads provider usage payloads and falls back to an estimate", () => {
  assert.deepEqual(
    readTokenUsage({
      response: { usage: { input_tokens: 120, output_tokens: 40 } },
    }),
    { inputTokens: 120, outputTokens: 40 },
  );
  assert.deepEqual(
    settleAgentCredits(
      "openai:gpt-6-luna",
      { inputTokens: null, outputTokens: null },
      0,
    ).credits,
    estimateAgentCredits("openai:gpt-6-luna", 0),
  );
});
