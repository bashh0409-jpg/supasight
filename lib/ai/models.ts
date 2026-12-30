export const AI_EFFORT_LABELS = {
  low: "Low",
  medium: "Medium",
  high: "High",
} as const;

export type AiEffort = keyof typeof AI_EFFORT_LABELS;

// Each model lists only the efforts its provider accepts, lowest first.
export const AI_MODELS = [
  {
    id: "qwen:qwen4-35b-a3b",
    label: "Qwen4-35B-A3B",
    provider: "openrouter",
    model: "qwen/qwen4-35b-a3b",
    efforts: ["low", "high"],
    defaultEffort: "low",
  },
  {
    id: "qwen:qwen4-max",
    label: "Qwen4 Max",
    provider: "openrouter",
    model: "qwen/qwen4-max",
    efforts: ["low", "high"],
    defaultEffort: "low",
  },
  {
    id: "openai:gpt-6-luna",
    label: "GPT-6 Luna",
    provider: "openai",
    model: "gpt-6-luna",
    efforts: ["low", "medium", "high"],
    defaultEffort: "low",
  },
  {
    id: "openai:gpt-6.2-sol",
    label: "GPT-6.2 Sol",
    provider: "openai",
    model: "gpt-6.2-sol",
    efforts: ["low", "medium", "high"],
    defaultEffort: "low",
  },
  {
    id: "anthropic:claude-haiku-5-5",
    label: "Claude Haiku 5.5",
    provider: "anthropic",
    model: "claude-haiku-5-5",
    efforts: ["low", "medium", "high"],
    defaultEffort: "medium",
  },
  {
    id: "anthropic:claude-sonnet-5-6",
    label: "Claude Sonnet 5.6",
    provider: "anthropic",
    model: "claude-sonnet-5-6",
    efforts: ["low", "medium", "high"],
    defaultEffort: "medium",
  },
  {
    id: "anthropic:claude-opus-5-6",
    label: "Claude Opus 5.6",
    provider: "anthropic",
    model: "claude-opus-5-6",
    efforts: ["low", "medium", "high"],
    defaultEffort: "medium",
  },
  {
    id: "google:gemini-4-hydrogen",
    label: "Gemini 4 Hydrogen",
    provider: "google",
    model: "gemini-4-hydrogen",
    efforts: ["low", "medium", "high"],
    defaultEffort: "low",
  },
  {
    id: "google:gemini-4-neon",
    label: "Gemini 4 Neon",
    provider: "google",
    model: "gemini-4-neon",
    efforts: ["low", "medium", "high"],
    defaultEffort: "low",
  },
  {
    id: "xai:grok-4.7",
    label: "Grok 4.7",
    provider: "openrouter",
    model: "x-ai/grok-4.7",
    efforts: ["low", "medium", "high"],
    defaultEffort: "low",
  },
] as const;

export const AUTO_MODEL_ID = "auto" as const;

export type AiModelId = (typeof AI_MODELS)[number]["id"];
export type AiModelSelectionId = AiModelId | typeof AUTO_MODEL_ID;
export type AiProvider = (typeof AI_MODELS)[number]["provider"];
export type AiModel = (typeof AI_MODELS)[number];

export function getAiModel(value: unknown): AiModel | null {
  return (
    AI_MODELS.find((model) => model.id === value) ?? null
  );
}

export function isAiEffort(model: AiModel, value: unknown): value is AiEffort {
  return model.efforts.some((effort) => effort === value);
}

export function getAiEffort(model: AiModel, value: unknown): AiEffort {
  return isAiEffort(model, value) ? value : model.defaultEffort;
}

/** Higher efforts think longer, so they need more time and output tokens. */
export function isRaisedEffort(model: AiModel, value: unknown) {
  const efforts: readonly AiEffort[] = model.efforts;
  return (
    efforts.indexOf(getAiEffort(model, value)) >
    efforts.indexOf(model.defaultEffort)
  );
}

export function isAutoModelId(
  value: unknown,
): value is typeof AUTO_MODEL_ID {
  return value === AUTO_MODEL_ID;
}

export function isAiModelSelectionId(
  value: unknown,
): value is AiModelSelectionId {
  return isAutoModelId(value) || getAiModel(value) !== null;
}

export function getAiModelSelectionLabel(value: unknown) {
  if (isAutoModelId(value)) return "Auto";
  return getAiModel(value)?.label ?? "AI";
}
