import type { AiModelId } from "../ai/models";

export type TokenUsage = {
  inputTokens: number | null;
  outputTokens: number | null;
};

type TokenPrice = { input: number; output: number };

// Dollars per million tokens. Some providers charge a higher rate for the whole
// request once its input passes a limit.
const MODEL_PRICES: Record<
  AiModelId,
  TokenPrice & { long?: TokenPrice & { above: number } }
> = {
  "qwen:qwen4-35b-a3b": { input: 0.06, output: 0.36 },
  "qwen:qwen4-max": { input: 1.425, output: 4.275 },
  "openai:gpt-6-luna": { input: 0.1, output: 0.5 },
  "openai:gpt-6.2-sol": {
    input: 2,
    output: 10,
    long: { above: 272_000, input: 4, output: 15 },
  },
  "anthropic:claude-haiku-5-5": {
    input: 0.1,
    output: 0.5,
    long: { above: 100_000, input: 0.5, output: 2.5 },
  },
  "anthropic:claude-sonnet-5-6": { input: 2, output: 10 },
  "anthropic:claude-opus-5-6": { input: 4, output: 20 },
  "google:gemini-4-hydrogen": { input: 1.5, output: 7.5 },
  "google:gemini-4-neon": { input: 3, output: 15 },
  "xai:grok-4.7": {
    input: 2,
    output: 6,
    long: { above: 200_000, input: 4, output: 12 },
  },
};

export const TRANSCRIBE_CREDITS = 1;
export const BACKGROUND_REMOVAL_CREDITS = 1;

export function creditsFromModelCost(dollars: number) {
  if (!Number.isFinite(dollars) || dollars <= 0) return 1;
  return Math.max(1, Math.ceil(dollars * 100));
}

export function creditsFromUsage(
  modelId: AiModelId,
  inputTokens: number,
  outputTokens: number,
) {
  const { long, ...standard } = MODEL_PRICES[modelId];
  const price = long && inputTokens > long.above ? long : standard;
  const dollars =
    (Math.max(0, inputTokens) / 1_000_000) * price.input +
    (Math.max(0, outputTokens) / 1_000_000) * price.output;
  return creditsFromModelCost(dollars);
}

export function estimateAgentTokens(attachmentCount: number) {
  const attachments = Math.max(0, attachmentCount);
  return {
    inputTokens: 8000 + attachments * 1500,
    outputTokens: 2000,
  };
}

export function estimateAgentCredits(
  modelId: AiModelId,
  attachmentCount: number,
) {
  const tokens = estimateAgentTokens(attachmentCount);
  return creditsFromUsage(modelId, tokens.inputTokens, tokens.outputTokens);
}

export function settleAgentCredits(
  modelId: AiModelId,
  usage: TokenUsage,
  attachmentCount: number,
) {
  if (
    typeof usage.inputTokens === "number" &&
    typeof usage.outputTokens === "number"
  ) {
    return {
      credits: creditsFromUsage(modelId, usage.inputTokens, usage.outputTokens),
      inputTokens: usage.inputTokens,
      outputTokens: usage.outputTokens,
    };
  }

  const estimate = estimateAgentTokens(attachmentCount);
  return {
    credits: creditsFromUsage(
      modelId,
      estimate.inputTokens,
      estimate.outputTokens,
    ),
    inputTokens: usage.inputTokens,
    outputTokens: usage.outputTokens,
  };
}

// Providers report final usage only when a run completes, so a stopped run is
// charged for its input and the text already sent, at about 4 characters a token.
export function estimateStoppedUsage(
  attachmentCount: number,
  sentCharacters: number,
): TokenUsage {
  return {
    inputTokens: estimateAgentTokens(attachmentCount).inputTokens,
    outputTokens: Math.ceil(sentCharacters / 4),
  };
}

export function readTokenUsage(value: unknown): TokenUsage | null {
  if (typeof value !== "object" || value === null) return null;
  const record = value as Record<string, unknown>;
  const nested =
    (typeof record.usage === "object" && record.usage !== null
      ? (record.usage as Record<string, unknown>)
      : null) ??
    (typeof record.response === "object" && record.response !== null
      ? readNestedUsage(record.response)
      : null) ??
    (typeof record.message === "object" && record.message !== null
      ? readNestedUsage(record.message)
      : null) ??
    (typeof record.interaction === "object" && record.interaction !== null
      ? readNestedUsage(record.interaction)
      : null);

  const source = nested ?? record;
  const inputTokens = readTokenCount(
    source.input_tokens ??
      source.prompt_tokens ??
      source.inputTokens ??
      source.total_input_tokens,
  );
  // Google reports thinking apart from the answer and bills both as output.
  const googleOutputTokens = readTokenCount(source.total_output_tokens);
  const outputTokens =
    googleOutputTokens === null
      ? readTokenCount(
          source.output_tokens ??
            source.completion_tokens ??
            source.outputTokens ??
            source.candidates_tokens,
        )
      : googleOutputTokens + (readTokenCount(source.total_thought_tokens) ?? 0);
  if (inputTokens === null && outputTokens === null) return null;
  return { inputTokens, outputTokens };
}

function readNestedUsage(value: object) {
  const record = value as Record<string, unknown>;
  return typeof record.usage === "object" && record.usage !== null
    ? (record.usage as Record<string, unknown>)
    : null;
}

function readTokenCount(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? Math.round(value)
    : null;
}

export function mergeTokenUsage(
  current: TokenUsage,
  next: TokenUsage | null,
): TokenUsage {
  if (!next) return current;
  return {
    inputTokens: next.inputTokens ?? current.inputTokens,
    outputTokens: next.outputTokens ?? current.outputTokens,
  };
}
