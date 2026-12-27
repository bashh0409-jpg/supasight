import { createClient } from "@/lib/supabase/server";
import { CANVAS_IMAGE_MAX_SIZE } from "@/lib/canvas-media";
import { createR2ReadUrl } from "@/lib/cloudflare/r2";
import { getAiModel } from "@/lib/ai/models";
import { FalImageError, removeImageBackground } from "@/lib/ai/fal-image";
import { AiProviderError } from "@/lib/ai/provider";
import { streamCanvasAgentResponse } from "@/lib/ai/provider-stream";
import type {
  AgentAttachment,
  AgentCanvasContext,
  AgentCanvasItemContext,
  AgentConversationTurn,
  AgentGeneratedImage,
  AgentResponse,
  AgentRequest,
} from "@/lib/ai/types";

export const maxDuration = 120;

const MAX_REQUEST_BYTES = 8 * 1024 * 1024;
const MAX_PROMPT_LENGTH = 4000;
const MAX_HISTORY_LENGTH = 12;
const MAX_CONTEXT_ITEMS = 200;
const MAX_ATTACHMENTS = 8;
const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;
const PROJECT_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ITEM_KEY_PATTERN =
  /^(?:image:[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}|shape:\d+)$/i;
const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);
const ALLOWED_TEXT_TYPES = new Set([
  "text/plain",
  "text/markdown",
  "text/csv",
  "application/json",
]);

type AgentEvent =
  | {
      type: "step_start";
      id: string;
      kind: "context" | "thinking" | "tool" | "response";
      title: string;
    }
  | { type: "delta"; id: string; text: string }
  | { type: "step_end"; id: string; ok?: boolean; title?: string }
  | { type: "result"; data: AgentResponse }
  | { type: "done" }
  | { type: "error"; message: string };

type JsonRecord = Record<string, unknown>;

async function readImageBlob(
  response: Response,
  maxSize: number,
  mediaType: string,
) {
  const contentLength = Number(response.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > maxSize) {
    await response.body?.cancel();
    throw new AiProviderError("The selected image exceeds the 10 MB limit.", 413);
  }
  if (!response.ok || !response.body) {
    throw new AiProviderError("Could not read the selected image.", 502);
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalBytes += value.byteLength;
    if (totalBytes > maxSize) {
      await reader.cancel();
      throw new AiProviderError("The selected image exceeds the 10 MB limit.", 413);
    }
    chunks.push(value);
  }
  const imageBytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    imageBytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new Blob([imageBytes.buffer], { type: mediaType });
}

async function runRemoveBackground(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  projectId: string | null,
  targetKey: string,
  onProgress: (message: string) => void,
): Promise<AgentGeneratedImage> {
  if (!projectId) {
    throw new AiProviderError(
      "Save this project before using background removal.",
      400,
    );
  }
  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("id")
    .eq("id", projectId)
    .eq("user_id", userId)
    .maybeSingle();
  if (projectError) {
    console.error(
      "Could not verify background-removal project ownership:",
      projectError,
    );
    throw new AiProviderError("Could not verify project ownership.", 500);
  }
  if (!project) {
    throw new AiProviderError(
      "Background removal requires a project you own.",
      403,
    );
  }

  const imageId = targetKey.slice("image:".length);
  const { data: image, error: imageError } = await supabase
    .from("project_canvas_images")
    .select("storage_provider, storage_path, file_name, mime_type, file_size")
    .eq("id", imageId)
    .eq("project_id", projectId)
    .maybeSingle();
  if (imageError) {
    console.error("Could not verify the selected canvas image:", imageError);
    throw new AiProviderError("Could not verify the selected image.", 500);
  }
  if (
    !image ||
    !image.storage_path ||
    !image.mime_type?.startsWith("image/") ||
    ![
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/gif",
      "image/avif",
    ].includes(image.mime_type)
  ) {
    throw new AiProviderError(
      "Background removal requires a stored image in this project.",
      400,
    );
  }
  if (
    typeof image.file_size === "number" &&
    (image.file_size < 1 || image.file_size > CANVAS_IMAGE_MAX_SIZE)
  ) {
    throw new AiProviderError("The selected image exceeds the 10 MB limit.", 413);
  }

  const { data: rateLimitAllowed, error: rateLimitError } = await supabase.rpc(
    "consume_canvas_image_action_rate_limit",
    { maximum_requests: 5, window_seconds: 600 },
  );
  if (rateLimitError) {
    console.error("Could not check the image-action rate limit:", rateLimitError);
    throw new AiProviderError(
      "Could not verify the background-removal rate limit. Please try again.",
      503,
    );
  }
  if (!rateLimitAllowed) {
    throw new AiProviderError(
      "Background removal is rate limited. Wait a few minutes before trying again.",
      429,
    );
  }

  let source: Blob;
  if (image.storage_provider === "r2") {
    const sourceResponse = await fetch(
      await createR2ReadUrl(image.storage_path),
    );
    source = await readImageBlob(
      sourceResponse,
      CANVAS_IMAGE_MAX_SIZE,
      image.mime_type,
    );
  } else if (image.storage_provider === "supabase") {
    const { data, error } = await supabase.storage
      .from("project-inspiration")
      .download(image.storage_path);
    if (error || !data) {
      console.error("Could not download the selected canvas image:", error);
      throw new AiProviderError("Could not read the selected image.", 502);
    }
    if (data.size < 1 || data.size > CANVAS_IMAGE_MAX_SIZE) {
      throw new AiProviderError("The selected image exceeds the 10 MB limit.", 413);
    }
    source = data;
  } else {
    throw new AiProviderError("The selected image storage is unsupported.", 400);
  }

  try {
    const result = await removeImageBackground(
      source,
      image.file_name,
      onProgress,
    );
    return { ...result, sourceKey: targetKey };
  } catch (error) {
    if (error instanceof FalImageError) {
      throw new AiProviderError(error.message, 502);
    }
    throw error;
  }
}

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null;
}

function errorResponse(message: string, status: number) {
  return new Response(`${JSON.stringify({ type: "error", message })}\n`, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

function parseContext(value: unknown): AgentCanvasContext | null {
  if (
    !isRecord(value) ||
    (value.scope !== "selection" && value.scope !== "canvas") ||
    (value.scope === "canvas" && value.selectedKey !== null) ||
    (value.selectedKey !== null &&
      (typeof value.selectedKey !== "string" ||
        !ITEM_KEY_PATTERN.test(value.selectedKey))) ||
    !Array.isArray(value.items) ||
    value.items.length > MAX_CONTEXT_ITEMS
  ) {
    return null;
  }

  const keys = new Set<string>();
  const items: AgentCanvasItemContext[] = [];
  for (const candidate of value.items) {
    if (
      !isRecord(candidate) ||
      typeof candidate.key !== "string" ||
      !ITEM_KEY_PATTERN.test(candidate.key) ||
      keys.has(candidate.key) ||
      typeof candidate.name !== "string" ||
      candidate.name.length > 255 ||
      !["image", "video", "frame", "shape", "link"].includes(
        candidate.kind as string,
      ) ||
      typeof candidate.x !== "number" ||
      !Number.isFinite(candidate.x) ||
      typeof candidate.y !== "number" ||
      !Number.isFinite(candidate.y) ||
      typeof candidate.width !== "number" ||
      !Number.isFinite(candidate.width) ||
      candidate.width <= 0 ||
      candidate.width > 20_000 ||
      typeof candidate.height !== "number" ||
      !Number.isFinite(candidate.height) ||
      candidate.height <= 0 ||
      candidate.height > 20_000 ||
      typeof candidate.editable !== "boolean" ||
      (candidate.fill !== undefined &&
        (typeof candidate.fill !== "string" ||
          !/^#[\da-f]{6}$/i.test(candidate.fill)))
    ) {
      return null;
    }

    keys.add(candidate.key);
    items.push({
      key: candidate.key,
      name: candidate.name,
      kind: candidate.kind as AgentCanvasItemContext["kind"],
      x: candidate.x,
      y: candidate.y,
      width: candidate.width,
      height: candidate.height,
      ...(typeof candidate.fill === "string" ? { fill: candidate.fill } : {}),
      editable: candidate.editable,
    });
  }

  if (value.selectedKey !== null && !keys.has(value.selectedKey)) return null;
  return {
    scope: value.scope,
    selectedKey: value.selectedKey,
    items,
  };
}

function parseHistory(value: unknown): AgentConversationTurn[] | null {
  if (!Array.isArray(value) || value.length > MAX_HISTORY_LENGTH) return null;
  const history: AgentConversationTurn[] = [];
  for (const turn of value) {
    if (
      !isRecord(turn) ||
      (turn.role !== "user" && turn.role !== "assistant") ||
      typeof turn.content !== "string" ||
      turn.content.length > MAX_PROMPT_LENGTH
    ) {
      return null;
    }
    history.push({ role: turn.role, content: turn.content });
  }
  return history;
}

function parseAttachments(value: unknown): AgentAttachment[] | null {
  if (!Array.isArray(value) || value.length > MAX_ATTACHMENTS) return null;
  const attachments: AgentAttachment[] = [];
  let totalBytes = 0;
  for (const candidate of value) {
    if (
      !isRecord(candidate) ||
      typeof candidate.kind !== "string" ||
      typeof candidate.name !== "string" ||
      candidate.name.length < 1 ||
      candidate.name.length > 255 ||
      typeof candidate.mediaType !== "string"
    ) {
      return null;
    }
    if (
      candidate.kind === "image" &&
      ALLOWED_IMAGE_TYPES.has(candidate.mediaType) &&
      typeof candidate.data === "string" &&
      /^[\da-z+/]+=*$/i.test(candidate.data)
    ) {
      const bytes = Math.floor((candidate.data.length * 3) / 4);
      totalBytes += bytes;
      if (bytes > MAX_ATTACHMENT_BYTES || totalBytes > MAX_ATTACHMENT_BYTES) {
        return null;
      }
      attachments.push({
        kind: "image",
        name: candidate.name,
        mediaType: candidate.mediaType,
        data: candidate.data,
      });
      continue;
    }
    if (
      candidate.kind === "text" &&
      ALLOWED_TEXT_TYPES.has(candidate.mediaType) &&
      typeof candidate.text === "string" &&
      candidate.text.length <= 100_000
    ) {
      totalBytes += new TextEncoder().encode(candidate.text).length;
      if (totalBytes > MAX_ATTACHMENT_BYTES) return null;
      attachments.push({
        kind: "text",
        name: candidate.name,
        mediaType: candidate.mediaType,
        text: candidate.text,
      });
      continue;
    }
    return null;
  }
  return attachments;
}

function parseRequest(value: unknown): AgentRequest | null {
  if (
    !isRecord(value) ||
    typeof value.modelId !== "string" ||
    !getAiModel(value.modelId) ||
    (value.projectId !== null &&
      (typeof value.projectId !== "string" ||
        !PROJECT_ID_PATTERN.test(value.projectId))) ||
    typeof value.prompt !== "string" ||
    value.prompt.length > MAX_PROMPT_LENGTH
  ) {
    return null;
  }
  const history = parseHistory(value.history);
  const context = parseContext(value.context);
  const attachments = parseAttachments(value.attachments);
  if (!history || !context || !attachments) return null;
  if (!value.prompt.trim() && attachments.length === 0) return null;

  return {
    modelId: value.modelId,
    projectId: value.projectId,
    prompt: value.prompt.trim(),
    history,
    context,
    attachments,
  };
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) {
    return errorResponse("Invalid request origin.", 403);
  }

  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getClaims();
  if (authError || !auth?.claims.sub) {
    return errorResponse("Sign in before using the canvas agent.", 401);
  }

  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_BYTES) {
    return errorResponse("The prompt and attachments are too large.", 413);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("The agent request is invalid.", 400);
  }
  if (
    new TextEncoder().encode(JSON.stringify(body)).length > MAX_REQUEST_BYTES
  ) {
    return errorResponse("The prompt and attachments are too large.", 413);
  }
  const agentRequest = parseRequest(body);
  if (!agentRequest) {
    return errorResponse("The agent request contains invalid or unsupported data.", 400);
  }

  if (agentRequest.projectId) {
    const { data: project, error: projectError } = await supabase
      .from("projects")
      .select("id")
      .eq("id", agentRequest.projectId)
      .maybeSingle();
    if (projectError) {
      console.error("Could not verify canvas agent project access:", projectError);
      return errorResponse("Could not verify access to this project.", 500);
    }
    if (!project) {
      return errorResponse(
        "This project could not be found or you do not have access.",
        404,
      );
    }
  }

  const model = getAiModel(agentRequest.modelId);
  if (!model) return errorResponse("Choose a supported AI model.", 400);

  const providerController = new AbortController();
  let clientDisconnected = false;
  let timedOut = false;
  const abortRequest = () => {
    clientDisconnected = true;
    providerController.abort();
  };
  request.signal.addEventListener("abort", abortRequest, { once: true });
  if (request.signal.aborted) abortRequest();
  const timeout = setTimeout(() => {
    timedOut = true;
    providerController.abort();
  }, 55_000);

  const streamBody = new ReadableStream<Uint8Array>({
    start(streamController) {
      const encoder = new TextEncoder();
      const send = (event: AgentEvent) => {
        if (clientDisconnected) return;
        try {
          streamController.enqueue(
            encoder.encode(`${JSON.stringify(event)}\n`),
          );
        } catch {
          clientDisconnected = true;
          providerController.abort();
        }
      };

      const contextStepId = crypto.randomUUID();
      let contextStepOpen = true;
      let thinkingStepId: string | null = null;
      let thinkingStepOpen = false;
      let responseStepId: string | null = null;
      send({
        type: "step_start",
        id: contextStepId,
        kind: "context",
        title: "Reading canvas context",
      });

      void (async () => {
        try {
          const result = await streamCanvasAgentResponse(
            model,
            agentRequest,
            providerController.signal,
            {
              onContextReady: () => {
                if (!contextStepOpen) return;
                send({ type: "step_end", id: contextStepId });
                contextStepOpen = false;
              },
              onThinkingDelta: (text) => {
                if (!thinkingStepOpen) {
                  const stepId = crypto.randomUUID();
                  thinkingStepId = stepId;
                  thinkingStepOpen = true;
                  send({
                    type: "step_start",
                    id: stepId,
                    kind: "thinking",
                    title: "Model thinking summary",
                  });
                }
                if (thinkingStepId) {
                  send({ type: "delta", id: thinkingStepId, text });
                }
              },
              onResponseDelta: (text) => {
                if (thinkingStepOpen && thinkingStepId) {
                  send({ type: "step_end", id: thinkingStepId });
                  thinkingStepOpen = false;
                }
                if (!responseStepId) {
                  responseStepId = crypto.randomUUID();
                  send({
                    type: "step_start",
                    id: responseStepId,
                    kind: "response",
                    title: "Generating response",
                  });
                }
                send({ type: "delta", id: responseStepId, text });
              },
            },
          );
          clearTimeout(timeout);
          if (clientDisconnected) return;
          if (thinkingStepOpen && thinkingStepId) {
            send({ type: "step_end", id: thinkingStepId });
            thinkingStepOpen = false;
          }
          if (responseStepId) {
            send({ type: "step_end", id: responseStepId });
          }
          const generatedImages: AgentGeneratedImage[] = [];
          for (const action of result.actions) {
            const stepId = crypto.randomUUID();
            send({
              type: "step_start",
              id: stepId,
              kind: "tool",
              title: "Removing image background",
            });
            try {
              const generatedImage = await runRemoveBackground(
                supabase,
                auth.claims.sub,
                agentRequest.projectId,
                action.targetKey,
                (message) => send({ type: "delta", id: stepId, text: message }),
              );
              generatedImages.push(generatedImage);
              send({ type: "step_end", id: stepId });
            } catch (error) {
              send({
                type: "step_end",
                id: stepId,
                ok: false,
                title: "Background removal failed",
              });
              throw error;
            }
          }
          const contextByKey = new Map(
            agentRequest.context.items.map((item) => [item.key, item]),
          );
          send({
            type: "result",
            data: {
              message:
                result.actions.length > 0
                  ? `${result.message}\n\nThe original image is unchanged. Review the new image before keeping it.`
                  : result.message,
              changes: result.changes.map((change) => ({
                ...change,
                targetName:
                  (result.actions.some(
                    (action) => action.targetKey === change.targetKey,
                  )
                    ? `${contextByKey.get(change.targetKey)?.name ?? "Image"} (result)`
                    : contextByKey.get(change.targetKey)?.name) ??
                  change.targetKey,
              })),
              ...(generatedImages.length > 0 ? { generatedImages } : {}),
            },
          });
          send({ type: "done" });
        } catch (error) {
          if (clientDisconnected) return;
          if (!timedOut && !(error instanceof AiProviderError)) {
            console.error(
              "Could not generate canvas agent response:",
              error instanceof Error ? error.name : "Unknown error",
            );
          }
          const message = timedOut
            ? "The model request timed out. Please try again."
            : error instanceof AiProviderError
              ? error.message
              : error instanceof FalImageError
                ? error.message
              : "Could not get a response from the selected model.";
          send({ type: "error", message });
        } finally {
          clearTimeout(timeout);
          request.signal.removeEventListener("abort", abortRequest);
          if (!clientDisconnected) {
            try {
              streamController.close();
            } catch {
              clientDisconnected = true;
            }
          }
        }
      })();
    },
    cancel() {
      clientDisconnected = true;
      providerController.abort();
      clearTimeout(timeout);
      request.signal.removeEventListener("abort", abortRequest);
    },
  });

  return new Response(streamBody, {
    headers: {
      "Cache-Control": "private, no-store, no-transform",
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
