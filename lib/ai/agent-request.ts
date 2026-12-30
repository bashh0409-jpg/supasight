import { CANVAS_ITEM_KEY_PATTERN } from "../ids";
import { MAX_AGENT_CONTEXT_TEXT_LENGTH, parseAgentAutoLayout, parseAgentCrop, parseAgentGrade, parseAgentTypography, parseAgentVideo } from "./validation";
import type {
  AgentAttachment,
  AgentCanvasContext,
  AgentCanvasItemContext,
  AgentConversationTurn,
} from "./types";

export const MAX_AGENT_PROMPT_LENGTH = 4000;
export const MAX_AGENT_HISTORY_LENGTH = 12;
export const MAX_AGENT_CONTEXT_ITEMS = 200;
export const MAX_AGENT_ATTACHMENTS = 8;
export const CANVAS_SNAPSHOT_ATTACHMENT_NAME = "canvas.jpg";
export const MAX_AGENT_TEXT_ATTACHMENT_CHARS = 100_000;
export const CLIENT_MAX_AGENT_ATTACHMENT_BYTES = 4 * 1024 * 1024;
export const API_MAX_AGENT_ATTACHMENT_BYTES = 5 * 1024 * 1024;

export const AGENT_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);
export const AGENT_TEXT_TYPES = new Set([
  "text/plain",
  "text/markdown",
  "text/csv",
  "application/json",
]);

const ITEM_KINDS: AgentCanvasItemContext["kind"][] = [
  "image",
  "video",
  "frame",
  "shape",
  "link",
  "text",
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isCanvasItemKind(
  value: unknown,
): value is AgentCanvasItemContext["kind"] {
  return (
    typeof value === "string" && ITEM_KINDS.some((kind) => kind === value)
  );
}

export function parseAgentCanvasContext(
  value: unknown,
): AgentCanvasContext | null {
  if (
    !isRecord(value) ||
    (value.scope !== "selection" && value.scope !== "canvas") ||
    (value.scope === "canvas" && value.selectedKey !== null) ||
    (value.selectedKey !== null &&
      (typeof value.selectedKey !== "string" ||
        !CANVAS_ITEM_KEY_PATTERN.test(value.selectedKey))) ||
    !Array.isArray(value.items) ||
    value.items.length > MAX_AGENT_CONTEXT_ITEMS
  ) {
    return null;
  }

  const keys = new Set<string>();
  const items: AgentCanvasItemContext[] = [];
  for (const candidate of value.items) {
    if (
      !isRecord(candidate) ||
      typeof candidate.key !== "string" ||
      !CANVAS_ITEM_KEY_PATTERN.test(candidate.key) ||
      keys.has(candidate.key) ||
      typeof candidate.name !== "string" ||
      candidate.name.length > 255 ||
      !isCanvasItemKind(candidate.kind) ||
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

    const typography = candidate.typography === undefined ? undefined : parseAgentTypography(candidate.typography);
    const autoLayout = candidate.autoLayout === undefined ? undefined : parseAgentAutoLayout(candidate.autoLayout);
    const crop = candidate.crop === undefined ? undefined : parseAgentCrop(candidate.crop);
    const grade = candidate.grade === undefined ? undefined : parseAgentGrade(candidate.grade);
    const video = candidate.video === undefined ? undefined : parseAgentVideo(candidate.video);
    if (
      typography === null ||
      autoLayout === null ||
      crop === null ||
      grade === null ||
      video === null ||
      (candidate.duration !== undefined && (typeof candidate.duration !== "number" || !Number.isFinite(candidate.duration) || candidate.duration <= 0)) ||
      (candidate.styleEditable !== undefined && typeof candidate.styleEditable !== "boolean") ||
      (candidate.parentKey !== undefined && (typeof candidate.parentKey !== "string" || !CANVAS_ITEM_KEY_PATTERN.test(candidate.parentKey))) ||
      (candidate.text !== undefined && (typeof candidate.text !== "string" || candidate.text.length > MAX_AGENT_CONTEXT_TEXT_LENGTH))
    ) {
      return null;
    }

    keys.add(candidate.key);
    items.push({
      key: candidate.key,
      name: candidate.name,
      kind: candidate.kind,
      x: candidate.x,
      y: candidate.y,
      width: candidate.width,
      height: candidate.height,
      ...(typeof candidate.fill === "string" ? { fill: candidate.fill } : {}),
      editable: candidate.editable,
      ...(candidate.styleEditable === true ? { styleEditable: true } : {}),
      ...(typeof candidate.parentKey === "string" ? { parentKey: candidate.parentKey } : {}),
      ...(typeof candidate.text === "string" ? { text: candidate.text } : {}),
      ...(typography ? { typography } : {}),
      ...(autoLayout ? { autoLayout } : {}),
      ...(crop ? { crop } : {}),
      ...(grade ? { grade } : {}),
      ...(video ? { video } : {}),
      ...(typeof candidate.duration === "number" ? { duration: candidate.duration } : {}),
    });
  }

  if (
    typeof value.selectedKey === "string" &&
    !keys.has(value.selectedKey)
  ) {
    return null;
  }
  return {
    scope: value.scope,
    selectedKey: value.selectedKey,
    items,
    ...(value.canCreate === true ? { canCreate: true } : {}),
  };
}

export function parseAgentHistory(
  value: unknown,
): AgentConversationTurn[] | null {
  if (!Array.isArray(value) || value.length > MAX_AGENT_HISTORY_LENGTH) {
    return null;
  }
  const history: AgentConversationTurn[] = [];
  for (const turn of value) {
    if (
      !isRecord(turn) ||
      (turn.role !== "user" && turn.role !== "assistant") ||
      typeof turn.content !== "string" ||
      turn.content.length > MAX_AGENT_PROMPT_LENGTH
    ) {
      return null;
    }
    history.push({ role: turn.role, content: turn.content });
  }
  return history;
}

export function parseAgentAttachments(
  value: unknown,
  maxBytes: number,
): AgentAttachment[] | null {
  if (!Array.isArray(value) || value.length > MAX_AGENT_ATTACHMENTS) {
    return null;
  }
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
      AGENT_IMAGE_TYPES.has(candidate.mediaType) &&
      typeof candidate.data === "string" &&
      /^[\da-z+/]+=*$/i.test(candidate.data)
    ) {
      const bytes = Math.floor((candidate.data.length * 3) / 4);
      totalBytes += bytes;
      if (bytes > maxBytes || totalBytes > maxBytes) {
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
      AGENT_TEXT_TYPES.has(candidate.mediaType) &&
      typeof candidate.text === "string" &&
      candidate.text.length <= MAX_AGENT_TEXT_ATTACHMENT_CHARS
    ) {
      totalBytes += new TextEncoder().encode(candidate.text).length;
      if (totalBytes > maxBytes) return null;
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
