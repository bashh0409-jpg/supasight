import assert from "node:assert/strict";
import { register } from "node:module";
import test from "node:test";

register("./agent-request.test-hooks.mjs", import.meta.url);

const { getAutoModelCandidates, resolveAutoModel } = await import("./auto-model.ts");
const { getAiEffort, getAiModel, isRaisedEffort } = await import("./models.ts");

test("keeps Auto on Qwen for the free plan", () => {
  assert.equal(
    resolveAutoModel({
      allModels: false,
      prompt: "Make a detailed layout with many frames",
      attachmentCount: 2,
      canvasItemCount: 12,
    }).id,
    "qwen:qwen4-35b-a3b",
  );
});

test("uses a lighter paid model for short Auto prompts", () => {
  assert.equal(
    resolveAutoModel({
      allModels: true,
      prompt: "Center the title",
      attachmentCount: 0,
      canvasItemCount: 2,
    }).id,
    "openai:gpt-6-luna",
  );
});

test("tries the preferred Auto model first, then other configured models", () => {
  const preferred = resolveAutoModel({
    allModels: true,
    prompt: "Match this reference",
    attachmentCount: 1,
  });
  assert.deepEqual(
    getAutoModelCandidates(preferred, true, (model) => model.provider !== "openai").map(
      (model) => model.id,
    ),
    [
      "anthropic:claude-sonnet-5-6",
      "qwen:qwen4-35b-a3b",
      "google:gemini-4-neon",
    ],
  );
});

test("uses a stronger paid model when Auto sees attachments or a busy canvas", () => {
  assert.equal(
    resolveAutoModel({
      allModels: true,
      prompt: "Match this reference",
      attachmentCount: 1,
    }).id,
    "anthropic:claude-sonnet-5-6",
  );
  assert.equal(
    resolveAutoModel({
      allModels: true,
      prompt: "Tidy the board",
      attachmentCount: 0,
      canvasItemCount: 8,
    }).id,
    "anthropic:claude-sonnet-5-6",
  );
});

test("offers only the efforts each model supports", () => {
  const qwen = getAiModel("qwen:qwen4-35b-a3b");
  const claude = getAiModel("anthropic:claude-sonnet-5-6");
  assert.equal(getAiEffort(qwen, undefined), "low");
  assert.equal(getAiEffort(qwen, "medium"), "low");
  assert.equal(getAiEffort(claude, undefined), "medium");
  assert.equal(getAiEffort(claude, "high"), "high");
  assert.equal(isRaisedEffort(claude, "medium"), false);
  assert.equal(isRaisedEffort(claude, "low"), false);
  assert.equal(isRaisedEffort(qwen, "high"), true);
});
