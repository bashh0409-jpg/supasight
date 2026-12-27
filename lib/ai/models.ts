export const AI_MODELS = [
  {
    id: "qwen:qwen4-35b-a3b",
    label: "Qwen4-35B-A3B",
    provider: "openrouter",
    model: "qwen/qwen4-35b-a3b",
  },
  {
    id: "openai:gpt-6-luna",
    label: "GPT-6 Luna",
    provider: "openai",
    model: "gpt-6-luna",
  },
  {
    id: "anthropic:claude-sonnet-5-6",
    label: "Claude Sonnet 5.6",
    provider: "anthropic",
    model: "claude-sonnet-5-6",
  },
  {
    id: "google:gemini-4-neon",
    label: "Gemini 4 Neon",
    provider: "google",
    model: "gemini-4-neon",
  },
] as const;

export type AiModelId = (typeof AI_MODELS)[number]["id"];
export type AiProvider = (typeof AI_MODELS)[number]["provider"];
export type AiModel = (typeof AI_MODELS)[number];

export function getAiModel(value: unknown): AiModel | null {
  return (
    AI_MODELS.find((model) => model.id === value) ?? null
  );
}
