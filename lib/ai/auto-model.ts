import { AI_MODELS, getAiModel, type AiModel, type AiModelId } from "./models";

// Auto stays within these, so adding a model to the menu can't raise its cost.
const AUTO_MODEL_IDS: readonly AiModelId[] = [
  "qwen:qwen4-35b-a3b",
  "openai:gpt-6-luna",
  "anthropic:claude-sonnet-5-6",
  "google:gemini-4-neon",
];

export function getAutoModelCandidates(
  preferred: AiModel,
  allModels: boolean,
  isConfigured: (model: AiModel) => boolean = () => true,
) {
  const pool = allModels ? [
        preferred,
        ...AI_MODELS.filter((model) => AUTO_MODEL_IDS.includes(model.id)),
      ] : [preferred];
  const seen = new Set<string>();
  return pool.filter((model) => {
    if (seen.has(model.id) || !isConfigured(model)) return false;
    seen.add(model.id);
    return true;
  });
}

const QWEN_MODEL = AI_MODELS[0];
const GPT_MODEL = getAiModel("openai:gpt-6-luna");
const CLAUDE_MODEL = getAiModel("anthropic:claude-sonnet-5-6");

export function resolveAutoModel({
  allModels,
  prompt,
  attachmentCount,
  canvasItemCount = 0,
}: {
  allModels: boolean;
  prompt: string;
  attachmentCount: number;
  canvasItemCount?: number;
}): AiModel {
  if (!allModels || !GPT_MODEL || !CLAUDE_MODEL) return QWEN_MODEL;

  const needsStrongerModel =
    attachmentCount > 0 ||
    prompt.trim().length >= 280 ||
    canvasItemCount >= 8;

  return needsStrongerModel ? CLAUDE_MODEL : GPT_MODEL;
}
