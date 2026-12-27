import {
  AGENT_IMAGE_TYPES,
  AGENT_TEXT_TYPES,
  CLIENT_MAX_AGENT_ATTACHMENT_BYTES,
  MAX_AGENT_ATTACHMENTS,
  MAX_AGENT_HISTORY_LENGTH,
  MAX_AGENT_TEXT_ATTACHMENT_CHARS,
} from "@/lib/ai/agent-request";
import type {
  AgentAttachment,
  AgentCanvasChange,
  AgentCanvasContext,
  AgentGeneratedImage,
  AgentResponse,
} from "@/lib/ai/types";
import type { ConversationMessage } from "./types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function readImageAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error(`Could not read "${file.name}".`));
    };
    reader.onerror = () => reject(new Error(`Could not read "${file.name}".`));
    reader.readAsDataURL(file);
  });
}

export async function serializeAttachments(
  attachments: { file: File }[],
): Promise<AgentAttachment[]> {
  if (attachments.length > MAX_AGENT_ATTACHMENTS) {
    throw new Error(`Attach no more than ${MAX_AGENT_ATTACHMENTS} files.`);
  }

  let totalBytes = 0;
  const serialized: AgentAttachment[] = [];
  for (const { file } of attachments) {
    totalBytes += file.size;
    if (totalBytes > CLIENT_MAX_AGENT_ATTACHMENT_BYTES) {
      throw new Error("Attached files must total 4 MB or less.");
    }

    const mediaType = file.type.toLowerCase();
    if (AGENT_IMAGE_TYPES.has(mediaType)) {
      const dataUrl = await readImageAsDataUrl(file);
      const data = dataUrl.slice(dataUrl.indexOf(",") + 1);
      serialized.push({
        kind: "image",
        name: file.name,
        mediaType,
        data,
      });
    } else if (
      AGENT_TEXT_TYPES.has(mediaType) &&
      file.size <= MAX_AGENT_TEXT_ATTACHMENT_CHARS
    ) {
      serialized.push({
        kind: "text",
        name: file.name,
        mediaType,
        text: await file.text(),
      });
    } else {
      throw new Error(
        `"${file.name}" is unsupported. Attach an image or a text, Markdown, CSV, or JSON file up to 100 KB.`,
      );
    }
  }
  return serialized;
}

export function parseAgentResponse(
  value: unknown,
  context: AgentCanvasContext,
): AgentResponse {
  if (
    !isRecord(value) ||
    typeof value.message !== "string" ||
    !Array.isArray(value.changes) ||
    (value.generatedImages !== undefined &&
      (!Array.isArray(value.generatedImages) ||
        value.generatedImages.length > 1))
  ) {
    throw new Error("The agent returned an invalid response.");
  }

  const changes: AgentCanvasChange[] = [];
  const allowedTargets = new Map(
    context.items
      .filter((item) => item.editable)
      .map((item) => [item.key, item]),
  );
  const seenTargets = new Set<string>();

  for (const candidate of value.changes) {
    if (
      !isRecord(candidate) ||
      typeof candidate.targetKey !== "string" ||
      typeof candidate.targetName !== "string" ||
      typeof candidate.rationale !== "string"
    ) {
      throw new Error("The agent returned an invalid canvas proposal.");
    }
    const target = allowedTargets.get(candidate.targetKey);
    if (!target || seenTargets.has(candidate.targetKey)) {
      throw new Error("The agent proposed a change outside the supplied canvas context.");
    }
    seenTargets.add(candidate.targetKey);

    const change: AgentCanvasChange = {
      targetKey: candidate.targetKey,
      targetName: candidate.targetName,
      rationale: candidate.rationale,
    };
    for (const key of ["x", "y", "width", "height"] as const) {
      if (candidate[key] === undefined) continue;
      if (
        typeof candidate[key] !== "number" ||
        !Number.isFinite(candidate[key])
      ) {
        throw new Error("The agent returned an invalid canvas measurement.");
      }
      change[key] = candidate[key];
    }
    if (candidate.fill !== undefined) {
      if (
        target.kind !== "frame" ||
        typeof candidate.fill !== "string" ||
        !/^#[\da-f]{6}$/i.test(candidate.fill)
      ) {
        throw new Error("The agent returned an invalid frame color.");
      }
      change.fill = candidate.fill;
    }
    if (
      change.x === undefined &&
      change.y === undefined &&
      change.width === undefined &&
      change.height === undefined &&
      change.fill === undefined
    ) {
      throw new Error("The agent returned an empty canvas change.");
    }
    changes.push(change);
  }
  const generatedImages: AgentGeneratedImage[] = [];
  for (const candidate of value.generatedImages ?? []) {
    if (
      !isRecord(candidate) ||
      typeof candidate.sourceKey !== "string" ||
      typeof candidate.fileName !== "string" ||
      candidate.fileName.length < 1 ||
      candidate.fileName.length > 255 ||
      candidate.mediaType !== "image/png" ||
      typeof candidate.data !== "string" ||
      candidate.data.length > Math.ceil((10 * 1024 * 1024) / 3) * 4 ||
      !/^[\da-z+/]+=*$/i.test(candidate.data)
    ) {
      throw new Error("The agent returned an invalid generated image.");
    }
    if (
      context.scope !== "selection" ||
      context.selectedKey !== candidate.sourceKey ||
      allowedTargets.get(candidate.sourceKey)?.kind !== "image"
    ) {
      throw new Error("The generated image does not match the selected image.");
    }
    generatedImages.push({
      sourceKey: candidate.sourceKey,
      fileName: candidate.fileName,
      mediaType: candidate.mediaType,
      data: candidate.data,
    });
  }
  return {
    message: value.message,
    changes,
    ...(generatedImages.length > 0 ? { generatedImages } : {}),
  };
}

export function requestsWholeCanvas(prompt: string) {
  const asksToArrange = /\b(?:arrange|rearrange|organize|reorganize|layout)\b/i.test(
    prompt,
  );
  return (
    /\b(?:whole|entire|all)\s+(?:of\s+the\s+)?canvas\b/i.test(prompt) ||
    /\b(?:arrange|rearrange|organize|reorganize)\s+(?:everything|all(?:\s+items?)?)\b/i.test(
      prompt,
    ) ||
    (asksToArrange && /\bcanvas\b/i.test(prompt))
  );
}

export function getAgentHistory(messages: ConversationMessage[]) {
  return messages
    .slice(-MAX_AGENT_HISTORY_LENGTH)
    .map(({ role, content }) => ({ role, content }));
}
