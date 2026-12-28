import "server-only";

import { MAX_AGENT_PROMPT_LENGTH } from "./agent-request";
import { AiProviderError } from "./provider";

const GEMINI_TRANSCRIBE_MODEL = "gemini-transcribe-1";
const OPENROUTER_TRANSCRIBE_MODEL = "openai/whisper-large-v3-turbo";
const OPENAI_TRANSCRIBE_MODEL = "gpt-4o-mini-transcribe";

type Transcriber = (audio: Buffer, key: string, signal: AbortSignal) => Promise<string>;

function failure(status?: number) {
  return status === 429
    ? new AiProviderError(
        "Transcription is rate-limited or its usage quota is exhausted.",
        429,
      )
    : new AiProviderError("Could not transcribe the recording.", 502);
}

function readText(result: unknown) {
  if (
    typeof result !== "object" ||
    result === null ||
    !("text" in result) ||
    typeof result.text !== "string"
  ) {
    throw failure();
  }
  return result.text;
}

function wavBlob(audio: Buffer) {
  return new Blob([new Uint8Array(audio)], { type: "audio/wav" });
}

function multipartTranscriber(url: string, model: string): Transcriber {
  return async (audio, key, signal) => {
    const form = new FormData();
    form.append("file", wavBlob(audio), "voice.wav");
    form.append("model", model);
    const response = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}` },
      body: form,
      signal,
    });
    if (!response.ok) {
      await response.body?.cancel();
      console.error("Transcription request failed:", { model, status: response.status });
      throw failure(response.status);
    }
    return readText(await response.json());
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

const transcribeWithGemini: Transcriber = async (audio, key, signal) => {
  const response = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
    method: "POST",
    headers: {
      "x-goog-api-key": key,
      "Content-Type": "application/json",
      "Api-Revision": "2026-05-20",
    },
    body: JSON.stringify({
      model: GEMINI_TRANSCRIBE_MODEL,
      input: [{ type: "audio", data: audio.toString("base64"), mime_type: "audio/wav" }],
      store: false,
    }),
    signal,
  });
  if (!response.ok) {
    await response.body?.cancel();
    console.error("Transcription request failed:", {
      model: GEMINI_TRANSCRIBE_MODEL,
      status: response.status,
    });
    throw failure(response.status);
  }
  const result: unknown = await response.json();
  if (!isRecord(result) || result.status !== "completed") throw failure();
  const steps = Array.isArray(result.steps) ? result.steps : [];
  return steps
    .flatMap((step) => (isRecord(step) && Array.isArray(step.content) ? step.content : []))
    .map((part) => (isRecord(part) && typeof part.text === "string" ? part.text : ""))
    .join("");
};

const TRANSCRIBERS: [string, Transcriber][] = [
  ["GEMINI_API_KEY", transcribeWithGemini],
  [
    "OPENROUTER_API_KEY",
    multipartTranscriber(
      "https://openrouter.ai/api/v1/audio/transcriptions",
      OPENROUTER_TRANSCRIBE_MODEL,
    ),
  ],
  [
    "OPENAI_API_KEY",
    multipartTranscriber("https://api.openai.com/v1/audio/transcriptions", OPENAI_TRANSCRIBE_MODEL),
  ],
];

export async function transcribeVoice(audio: Buffer, signal: AbortSignal) {
  let lastError: AiProviderError | null = null;
  for (const [keyName, transcribe] of TRANSCRIBERS) {
    const key = process.env[keyName];
    if (!key) continue;
    try {
      const text = (await transcribe(audio, key, signal)).trim();
      // Whisper can answer silence with stray punctuation.
      return /[\p{L}\p{N}]/u.test(text) ? text.slice(0, MAX_AGENT_PROMPT_LENGTH) : "";
    } catch (error) {
      if (signal.aborted) throw error;
      lastError = error instanceof AiProviderError ? error : failure();
      if (!(error instanceof AiProviderError)) {
        console.error("Transcription provider failed:", {
          keyName,
          status: (error as { status?: number })?.status,
        });
      }
    }
  }
  throw (
    lastError ??
    new AiProviderError(
      "Voice transcription is not configured. Set GEMINI_API_KEY, OPENROUTER_API_KEY, or OPENAI_API_KEY on the server.",
      503,
    )
  );
}
