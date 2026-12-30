import assert from "node:assert/strict";
import test from "node:test";
import {
  creditsFromUsage,
  estimateAgentCredits,
  estimateStoppedUsage,
  readTokenUsage,
  settleAgentCredits,
} from "./credits.ts";
import { billingErrorFromUnknown } from "./errors.ts";

test("shows database credit errors as tokens", () => {
  const error = billingErrorFromUnknown(
    { message: "You do not have enough AI credits for this request." },
    "Could not update billing.",
  );
  assert.equal(error.message, "You do not have enough tokens for this request.");
  assert.equal(error.status, 402);
});

test("charges a stopped run for the output already sent", () => {
  const charge = (sentCharacters) =>
    settleAgentCredits(
      "google:gemini-4-neon",
      estimateStoppedUsage(0, sentCharacters),
      0,
    ).credits;
  assert.equal(charge(4), 3);
  assert.equal(charge(40_000), 18);
});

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
    readTokenUsage({
      interaction: {
        usage: {
          total_input_tokens: 7,
          total_output_tokens: 20,
          total_thought_tokens: 22,
        },
      },
    }),
    { inputTokens: 7, outputTokens: 42 },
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

test("charges the long-prompt rate only above a model's limit", () => {
  assert.equal(creditsFromUsage("anthropic:claude-haiku-5-5", 99_000, 0), 1);
  assert.equal(creditsFromUsage("anthropic:claude-haiku-5-5", 200_000, 0), 10);
  assert.equal(creditsFromUsage("anthropic:claude-opus-5-6", 1_000_000, 0), 400);
});
