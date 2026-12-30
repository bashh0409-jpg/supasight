import "server-only";

import { getAiEffort, type AiModel } from "./models";
import {
  AiProviderError,
  SYSTEM_PROMPT,
  buildPrompt,
  getHistoryMessages,
  getImageAttachments,
  getMaxOutputTokens,
  getProviderKey,
  normalizeAgentConversation,
} from "./provider";
import type { AgentModelResult, AgentRequest } from "./types";
import { validateAgentModelResult } from "./validation";
import { readSseEvents } from "./sse";
import {
  mergeTokenUsage,
  readTokenUsage,
  type TokenUsage,
} from "@/lib/billing/credits";

const EMPTY_USAGE: TokenUsage = { inputTokens: null, outputTokens: null };

export type AgentStreamResult = {
  result: AgentModelResult;
  usage: TokenUsage;
};

type StreamCallbacks = {
  onContextReady: () => void;
  onThinkingDelta: (text: string) => void;
  onResponseDelta: (text: string) => void;
};

const OUTPUT_LIMIT_MESSAGE =
  "The selected model reached its output limit before returning a final response. Try again or arrange fewer canvas items at once.";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function providerFailureMessage(status: number) {
  if (status === 401 || status === 403) {
    return "The selected provider rejected its configured API key.";
  }
  if (status === 429) {
    return "The selected model is rate-limited or its usage quota is exhausted.";
  }
  return `The selected model provider returned an error (HTTP ${status}).`;
}

async function postEventStream(
  url: string,
  headers: Record<string, string>,
  body: unknown,
  signal: AbortSignal,
) {
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      signal,
    });
  } catch (error) {
    if (signal.aborted) throw error;
    throw new AiProviderError("Could not reach the selected model provider.", 502);
  }

  if (!response.ok) {
    const errorBody = await response.json().catch(() => null);
    const errorMessage =
      isRecord(errorBody) && isRecord(errorBody.error) && typeof errorBody.error.message === "string"
        ? errorBody.error.message
        : isRecord(errorBody) && typeof errorBody.message === "string"
          ? errorBody.message
          : null;
    console.error("AI provider request failed:", {
      status: response.status,
      message: errorMessage,
    });
    const status = response.status === 429 ? 429 : 502;
    throw new AiProviderError(providerFailureMessage(response.status), status);
  }
  if (!response.body) {
    throw new AiProviderError("The selected model did not return a stream.", 502);
  }
  return response.body;
}

function appendOutput(
  output: string,
  delta: unknown,
  callbacks: StreamCallbacks,
) {
  if (typeof delta !== "string" || delta.length === 0) return output;
  callbacks.onResponseDelta(delta);
  return output + delta;
}

function extractTextContent(value: unknown) {
  if (typeof value === "string") return value;
  if (!Array.isArray(value)) return "";
  return value
    .filter(
      (part): part is Record<string, unknown> & { text: string } =>
        isRecord(part) && typeof part.text === "string",
    )
    .map((part) => part.text)
    .join("");
}

function getGoogleInput(request: AgentRequest, prompt: string) {
  const priorConversation = request.history
    .map(
      (turn) =>
        `${turn.role === "assistant" ? "Assistant" : "User"}: ${turn.content}`,
    )
    .join("\n\n");
  const text = priorConversation
    ? `${priorConversation}\n\nUser: ${prompt}`
    : prompt;
  return [
    { type: "text", text },
    ...getImageAttachments(request.attachments).map((attachment) => ({
      type: "image",
      data: attachment.data,
      mime_type: attachment.mediaType,
    })),
  ];
}

async function streamOpenAi(
  model: AiModel,
  request: AgentRequest,
  prompt: string,
  key: string,
  signal: AbortSignal,
  callbacks: StreamCallbacks,
) {
  const body = await postEventStream(
    "https://api.openai.com/v1/responses",
    {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    {
      model: model.model,
      instructions: SYSTEM_PROMPT,
      input: [
        ...getHistoryMessages(request),
        {
          role: "user",
          content: [
            { type: "input_text", text: prompt },
            ...getImageAttachments(request.attachments).map((attachment) => ({
              type: "input_image",
              image_url: `data:${attachment.mediaType};base64,${attachment.data}`,
            })),
          ],
        },
      ],
      text: { format: { type: "json_object" } },
      reasoning: {
        effort: getAiEffort(model, request.effort),
        summary: "auto",
      },
      max_output_tokens: getMaxOutputTokens(request, model),
      stream: true,
      store: false,
    },
    signal,
  );
  let output = "";
  let completed = false;
  let usage = EMPTY_USAGE;
  for await (const event of readSseEvents(body, signal)) {
    const data = event.data;
    usage = mergeTokenUsage(usage, readTokenUsage(data));
    if (event.type === "done") {
      completed = true;
      break;
    }
    if (event.type === "response.output_text.delta") {
      output = appendOutput(output, data?.delta, callbacks);
    } else if (event.type === "response.reasoning_summary_text.delta") {
      if (typeof data?.delta === "string") callbacks.onThinkingDelta(data.delta);
    } else if (event.type === "response.completed") {
      completed = true;
    } else if (event.type === "response.incomplete") {
      const response = data?.response;
      const details =
        isRecord(response) && isRecord(response.incomplete_details)
          ? response.incomplete_details
          : null;
      throw new AiProviderError(
        details?.reason === "max_output_tokens"
          ? OUTPUT_LIMIT_MESSAGE
          : "The selected model ended before completing its response.",
        502,
      );
    } else if (
      event.type === "response.failed" ||
      event.type === "error" ||
      event.type === "response.error"
    ) {
      throw new AiProviderError("The selected model could not complete the request.", 502);
    }
  }
  if (!completed) {
    throw new AiProviderError("The selected model stream ended unexpectedly.", 502);
  }
  return { output, usage };
}

async function streamAnthropic(
  model: AiModel,
  request: AgentRequest,
  prompt: string,
  key: string,
  signal: AbortSignal,
  callbacks: StreamCallbacks,
) {
  const body = await postEventStream(
    "https://api.anthropic.com/v1/messages",
    {
      "x-api-key": key,
      "anthropic-version": "2026-10-21",
      "content-type": "application/json",
    },
    {
      model: model.model,
      system: SYSTEM_PROMPT,
      messages: [
        ...getHistoryMessages(request),
        {
          role: "user",
          content: [
            { type: "text", text: prompt },
            ...getImageAttachments(request.attachments).map((attachment) => ({
              type: "image",
              source: {
                type: "base64",
                media_type: attachment.mediaType,
                data: attachment.data,
              },
            })),
          ],
        },
      ],
      max_tokens: getMaxOutputTokens(request, model),
      thinking: { type: "adaptive", display: "summarized" },
      output_config: { effort: getAiEffort(model, request.effort) },
      stream: true,
    },
    signal,
  );
  let output = "";
  let completed = false;
  let usage = EMPTY_USAGE;
  for await (const event of readSseEvents(body, signal)) {
    const data = event.data;
    usage = mergeTokenUsage(usage, readTokenUsage(data));
    if (event.type === "content_block_delta" && isRecord(data?.delta)) {
      const delta = data.delta;
      if (delta.type === "text_delta") {
        output = appendOutput(output, delta.text, callbacks);
      } else if (delta.type === "thinking_delta") {
        if (typeof delta.thinking === "string") {
          callbacks.onThinkingDelta(delta.thinking);
        }
      }
    } else if (event.type === "message_delta" && isRecord(data?.delta)) {
      if (data.delta.stop_reason === "max_tokens") {
        throw new AiProviderError(OUTPUT_LIMIT_MESSAGE, 502);
      }
    } else if (event.type === "message_stop") {
      completed = true;
    } else if (event.type === "error") {
      throw new AiProviderError("The selected model could not complete the request.", 502);
    }
  }
  if (!completed) {
    throw new AiProviderError("The selected model stream ended unexpectedly.", 502);
  }
  return { output, usage };
}

async function streamGoogle(
  model: AiModel,
  request: AgentRequest,
  prompt: string,
  key: string,
  signal: AbortSignal,
  callbacks: StreamCallbacks,
) {
  const body = await postEventStream(
    "https://generativelanguage.googleapis.com/v1beta/interactions?alt=sse",
    {
      "x-goog-api-key": key,
      "Content-Type": "application/json",
      "Api-Revision": "2026-05-20",
    },
    {
      model: model.model,
      system_instruction: SYSTEM_PROMPT,
      input: getGoogleInput(request, prompt),
      generation_config: {
        thinking_level: getAiEffort(model, request.effort),
        thinking_summaries: "auto",
        max_output_tokens: getMaxOutputTokens(request, model),
      },
      response_format: { type: "text", mime_type: "application/json" },
      stream: true,
      store: false,
    },
    signal,
  );
  let output = "";
  let completed = false;
  let usage = EMPTY_USAGE;
  for await (const event of readSseEvents(body, signal)) {
    const data = event.data;
    usage = mergeTokenUsage(usage, readTokenUsage(data));
    if (event.type === "done") {
      completed = true;
      break;
    }
    if (event.type === "step.delta" && isRecord(data?.delta)) {
      const delta = data.delta;
      if (delta.type === "text") {
        output = appendOutput(output, delta.text, callbacks);
      } else if (
        delta.type === "thought_summary" &&
        isRecord(delta.content) &&
        typeof delta.content.text === "string"
      ) {
        callbacks.onThinkingDelta(delta.content.text);
      }
    } else if (event.type === "interaction.completed") {
      completed = true;
    } else if (event.type === "error" || event.type === "interaction.failed") {
      throw new AiProviderError("The selected model could not complete the request.", 502);
    }
  }
  if (!completed) {
    throw new AiProviderError("The selected model stream ended unexpectedly.", 502);
  }
  return { output, usage };
}

async function streamOpenRouter(
  model: AiModel,
  request: AgentRequest,
  prompt: string,
  key: string,
  signal: AbortSignal,
  callbacks: StreamCallbacks,
) {
  const content = [
    { type: "text", text: prompt },
    ...getImageAttachments(request.attachments).map((attachment) => ({
      type: "image_url",
      image_url: {
        url: `data:${attachment.mediaType};base64,${attachment.data}`,
      },
    })),
  ];
  const body = await postEventStream(
    "https://openrouter.ai/api/v1/chat/completions",
    {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    {
      model: model.model,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        ...getHistoryMessages(request),
        { role: "user", content },
      ],
      response_format: { type: "json_object" },
      max_completion_tokens: getMaxOutputTokens(request, model),
      reasoning: {
        effort: getAiEffort(model, request.effort),
        exclude: true,
      },
      stream: true,
    },
    signal,
  );
  let output = "";
  let completed = false;
  let usage = EMPTY_USAGE;
  for await (const event of readSseEvents(body, signal)) {
    const data = event.data;
    usage = mergeTokenUsage(usage, readTokenUsage(data));
    if (event.type === "done") {
      completed = true;
      break;
    }
    if (isRecord(data?.error)) {
      throw new AiProviderError("The selected model could not complete the request.", 502);
    }
    const choices = data?.choices;
    if (!Array.isArray(choices) || !isRecord(choices[0])) continue;
    const choice = choices[0];
    if (choice.finish_reason === "length") {
      throw new AiProviderError(OUTPUT_LIMIT_MESSAGE, 502);
    }
    if (!isRecord(choice.delta)) continue;
    const delta = extractTextContent(choice.delta.content);
    output = appendOutput(output, delta, callbacks);
    if (choice.finish_reason !== null && choice.finish_reason !== undefined) {
      completed = true;
    }
  }
  if (!completed) {
    throw new AiProviderError("The selected model stream ended unexpectedly.", 502);
  }
  return { output, usage };
}

function parseModelResult(output: string, request: AgentRequest) {
  if (!output) {
    throw new AiProviderError(
      "The selected model returned no response text. Please try again.",
      502,
    );
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(output);
  } catch {
    throw new AiProviderError(
      "The selected model returned an unreadable response. Please try again.",
      502,
    );
  }
  try {
    return validateAgentModelResult(parsed, request.context);
  } catch (error) {
    if (error instanceof Error) {
      throw new AiProviderError(`${error.message} Please try again.`, 502);
    }
    throw new AiProviderError(
      "The selected model returned an invalid response. Please try again.",
      502,
    );
  }
}

export async function streamCanvasAgentResponse(
  model: AiModel,
  request: AgentRequest,
  signal: AbortSignal,
  callbacks: StreamCallbacks,
): Promise<AgentStreamResult> {
  request = normalizeAgentConversation(request);
  const prompt = buildPrompt(request);
  callbacks.onContextReady();
  const key = getProviderKey(model);
  let streamed: { output: string; usage: TokenUsage };
  switch (model.provider) {
    case "openai":
      streamed = await streamOpenAi(model, request, prompt, key, signal, callbacks);
      break;
    case "anthropic":
      streamed = await streamAnthropic(
        model,
        request,
        prompt,
        key,
        signal,
        callbacks,
      );
      break;
    case "google":
      streamed = await streamGoogle(model, request, prompt, key, signal, callbacks);
      break;
    case "openrouter":
      streamed = await streamOpenRouter(
        model,
        request,
        prompt,
        key,
        signal,
        callbacks,
      );
      break;
  }
  return {
    result: parseModelResult(streamed.output, request),
    usage: streamed.usage,
  };
}
