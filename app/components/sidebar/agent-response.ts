import {
  AGENT_IMAGE_TYPES,
  AGENT_TEXT_TYPES,
  CANVAS_SNAPSHOT_ATTACHMENT_NAME,
  CLIENT_MAX_AGENT_ATTACHMENT_BYTES,
  MAX_AGENT_ATTACHMENTS,
  MAX_AGENT_HISTORY_LENGTH,
  MAX_AGENT_PROMPT_LENGTH,
  MAX_AGENT_TEXT_ATTACHMENT_CHARS,
} from "@/lib/ai/agent-request";
import type {
  AgentAttachment,
  AgentCanvasChange,
  AgentCanvasContext,
  AgentGeneratedImage,
  AgentQuestion,
  AgentResponse,
} from "@/lib/ai/types";
import { parseAgentQuestions, validateAgentModelResult } from "@/lib/ai/validation";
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

/** Leaves out the canvas snapshot, which the app adds first by itself. */
export function getUserAttachments(attachments: AgentAttachment[]) {
  return attachments.filter(
    ({ name }, index) => index > 0 || name !== CANVAS_SNAPSHOT_ATTACHMENT_NAME,
  );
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

  const questions = parseAgentQuestions(value.questions);
  if (
    !questions ||
    (questions.length > 0 &&
      (value.changes.length > 0 ||
        (Array.isArray(value.generatedImages) && value.generatedImages.length > 0)))
  ) {
    throw new Error("The agent returned an invalid response.");
  }

  const changes: AgentCanvasChange[] = [];
  const allowedTargets = new Map(
    context.items
      .filter((item) => item.editable)
      .map((item) => [item.key, item]),
  );
  const names: string[] = [];
  const proposals = value.changes.map((candidate) => {
    if (!isRecord(candidate) || typeof candidate.targetName !== "string") {
      throw new Error("The agent returned an invalid canvas proposal.");
    }
    const { targetName, ...proposal } = candidate;
    names.push(targetName);
    return proposal;
  });
  if (proposals.length > 0) {
    const validated = validateAgentModelResult({ message: "Proposal", changes: proposals }, context);
    validated.changes.forEach((change, index) => changes.push({ ...change, targetName: names[index] }));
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
    ...(questions.length > 0 ? { questions } : {}),
  };
}

export function formatAgentQuestions(questions: AgentQuestion[]) {
  return questions
    .map((question, index) => {
      const options = question.options
        .map((option) => `- ${option.label}${option.recommended ? " (recommended)" : ""}`)
        .join("\n");
      const choice = question.multiple ? " (choose one or more)" : "";
      return `${index + 1}. ${question.prompt}${choice}\n${options}`;
    })
    .join("\n\n");
}

export function formatAgentQuestionReply(
  questions: AgentQuestion[],
  answers: Record<string, { optionIds?: string[]; custom?: string }>,
) {
  const lines: string[] = [];
  for (const question of questions) {
    const answer = answers[question.id];
    const custom = answer?.custom?.trim() ?? "";
    const selected = question.options.filter((item) => answer?.optionIds?.includes(item.id));
    const text = custom || (selected.length > 0
      ? (question.multiple ? selected.map((item) => `- ${item.label}`).join("\n") : selected[0].label)
      : "");
    if (!text) return null;
    lines.push(questions.length === 1 ? text : `${question.prompt}\n${text}`);
  }
  const reply = lines.join("\n\n");
  return reply.length <= MAX_AGENT_PROMPT_LENGTH ? reply : null;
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
  return messages.slice(-MAX_AGENT_HISTORY_LENGTH).map((message) => {
    const questions = message.questions?.length
      ? `\n\n${formatAgentQuestions(message.questions)}`
      : "";
    return {
      role: message.role,
      content: `${message.content}${questions}`.slice(0, MAX_AGENT_PROMPT_LENGTH),
    };
  });
}
