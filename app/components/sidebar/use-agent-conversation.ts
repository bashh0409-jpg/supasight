"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import { getAiModel } from "@/lib/ai/models";
import { createClient } from "@/lib/supabase/client";
import type {
  AgentAttachment,
  AgentCanvasContext,
  AgentCanvasItemContext,
  AgentConversationTurn,
  AgentRequest,
} from "@/lib/ai/types";
import type { ConversationMessage } from "./types";

type MessageState = {
  scopeKey: string;
  messages: ConversationMessage[];
};

type LoadState = {
  scopeKey: string;
  userId: string | null;
};

type SaveSnapshot = {
  scopeKey: string;
  serialized: string;
};

const ITEM_KEY_PATTERN =
  /^(?:image:[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}|shape:\d+)$/i;
const IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);
const TEXT_TYPES = new Set([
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

function parseSavedContext(value: unknown): AgentCanvasContext | null {
  if (
    !isRecord(value) ||
    (value.scope !== "selection" && value.scope !== "canvas") ||
    (value.selectedKey !== null &&
      (typeof value.selectedKey !== "string" ||
        !ITEM_KEY_PATTERN.test(value.selectedKey))) ||
    (value.scope === "canvas" && value.selectedKey !== null) ||
    !Array.isArray(value.items) ||
    value.items.length > 200
  ) {
    return null;
  }

  const items: AgentCanvasItemContext[] = [];
  const keys = new Set<string>();
  for (const candidate of value.items) {
    if (
      !isRecord(candidate) ||
      typeof candidate.key !== "string" ||
      !ITEM_KEY_PATTERN.test(candidate.key) ||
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
  };
}

function parseSavedHistory(value: unknown): AgentConversationTurn[] | null {
  if (!Array.isArray(value) || value.length > 12) return null;
  const history: AgentConversationTurn[] = [];
  for (const turn of value) {
    if (
      !isRecord(turn) ||
      (turn.role !== "user" && turn.role !== "assistant") ||
      typeof turn.content !== "string" ||
      turn.content.length > 4000
    ) {
      return null;
    }
    history.push({ role: turn.role, content: turn.content });
  }
  return history;
}

function parseSavedAttachments(value: unknown): AgentAttachment[] | null {
  if (!Array.isArray(value) || value.length > 8) return null;
  const attachments: AgentAttachment[] = [];
  let totalBytes = 0;
  for (const attachment of value) {
    if (
      !isRecord(attachment) ||
      typeof attachment.name !== "string" ||
      attachment.name.length < 1 ||
      attachment.name.length > 255 ||
      typeof attachment.mediaType !== "string"
    ) {
      return null;
    }
    if (
      attachment.kind === "image" &&
      IMAGE_TYPES.has(attachment.mediaType) &&
      typeof attachment.data === "string" &&
      /^[\da-z+/]+=*$/i.test(attachment.data)
    ) {
      totalBytes += Math.floor((attachment.data.length * 3) / 4);
      if (totalBytes > 4 * 1024 * 1024) return null;
      attachments.push({
        kind: "image",
        name: attachment.name,
        mediaType: attachment.mediaType,
        data: attachment.data,
      });
      continue;
    }
    if (
      attachment.kind === "text" &&
      TEXT_TYPES.has(attachment.mediaType) &&
      typeof attachment.text === "string" &&
      attachment.text.length <= 100_000
    ) {
      totalBytes += new TextEncoder().encode(attachment.text).length;
      if (totalBytes > 4 * 1024 * 1024) return null;
      attachments.push({
        kind: "text",
        name: attachment.name,
        mediaType: attachment.mediaType,
        text: attachment.text,
      });
      continue;
    }
    return null;
  }
  return attachments;
}

function parseSavedRequest(value: unknown, projectId: string | null) {
  const model =
    isRecord(value) && typeof value.modelId === "string"
      ? getAiModel(value.modelId)
      : null;
  if (
    !isRecord(value) ||
    !model ||
    value.projectId !== projectId ||
    typeof value.prompt !== "string" ||
    value.prompt.length > 4000
  ) {
    return null;
  }
  const history = parseSavedHistory(value.history);
  const context = parseSavedContext(value.context);
  const attachments = parseSavedAttachments(value.attachments);
  if (!history || !context || !attachments) return null;
  return {
    modelId: model.id,
    projectId,
    prompt: value.prompt,
    history,
    context,
    attachments,
  } satisfies AgentRequest;
}

function parseSavedMessages(
  value: unknown,
  projectId: string | null,
): ConversationMessage[] {
  if (!Array.isArray(value) || value.length > 500) {
    throw new Error("The saved conversation has an invalid format.");
  }
  const messages: ConversationMessage[] = [];
  for (const item of value) {
    if (
      !isRecord(item) ||
      typeof item.id !== "string" ||
      (item.role !== "user" && item.role !== "assistant") ||
      typeof item.content !== "string"
    ) {
      throw new Error("The saved conversation has an invalid message.");
    }
    const request =
      item.request === undefined
        ? undefined
        : parseSavedRequest(item.request, projectId);
    if (item.request !== undefined && !request) {
      throw new Error("The saved conversation contains an invalid request.");
    }
    messages.push({
      id: item.id,
      role: item.role,
      content: item.content,
      ...(request ? { request } : {}),
    });
  }
  return messages;
}

function serializeMessages(messages: ConversationMessage[]) {
  return messages.map((message) => {
    const savedMessage: ConversationMessage = { ...message };
    delete savedMessage.checkpointId;
    if (savedMessage.request) {
      savedMessage.request = { ...savedMessage.request, history: [] };
    }
    return savedMessage;
  });
}

export function useAgentConversation(projectId: string | null) {
  const scopeKey = projectId ? `project:${projectId}` : "local";
  const [messageState, setMessageState] = useState<MessageState>({
    scopeKey,
    messages: [],
  });
  const [loadState, setLoadState] = useState<LoadState | null>(null);
  const [errorState, setErrorState] = useState<{
    scopeKey: string;
    message: string;
  } | null>(null);
  const loadedScopeRef = useRef<string | null>(null);
  const currentScopeRef = useRef(scopeKey);
  const lastSavedRef = useRef<SaveSnapshot | null>(null);
  const saveQueueRef = useRef<Promise<void>>(Promise.resolve());

  const messages = useMemo(
    () =>
      messageState.scopeKey === scopeKey ? messageState.messages : [],
    [messageState, scopeKey],
  );
  const setMessages = useCallback<Dispatch<SetStateAction<ConversationMessage[]>>>(
    (action) => {
      setMessageState((current) => {
        const currentMessages =
          current.scopeKey === scopeKey ? current.messages : [];
        return {
          scopeKey,
          messages:
            typeof action === "function"
              ? action(currentMessages)
              : action,
        };
      });
    },
    [scopeKey],
  );

  useEffect(() => {
    currentScopeRef.current = scopeKey;
  }, [scopeKey]);

  useEffect(() => {
    let active = true;
    loadedScopeRef.current = null;
    lastSavedRef.current = null;

    void (async () => {
      try {
        const client = createClient();
        const {
          data: { user },
          error: userError,
        } = await client.auth.getUser();
        if (userError || !user) {
          throw new Error("Sign in to load and save this conversation.");
        }

        const { data, error } = await client
          .from("canvas_agent_conversations")
          .select("messages")
          .eq("user_id", user.id)
          .eq("scope_key", scopeKey)
          .maybeSingle();
        if (error) throw new Error("Could not load the saved conversation.");

        const restoredMessages = data
          ? parseSavedMessages(data.messages, projectId)
          : [];
        const serialized = JSON.stringify(serializeMessages(restoredMessages));
        if (!active) return;

        loadedScopeRef.current = scopeKey;
        lastSavedRef.current = { scopeKey, serialized };
        setErrorState(null);
        setMessageState({ scopeKey, messages: restoredMessages });
        setLoadState({ scopeKey, userId: user.id });
      } catch (error) {
        if (!active) return;
        setErrorState({
          scopeKey,
          message:
            error instanceof Error
              ? error.message
              : "Could not load the saved conversation.",
        });
        setLoadState({ scopeKey, userId: null });
      }
    })();

    return () => {
      active = false;
    };
  }, [projectId, scopeKey]);

  const isLoading = loadState?.scopeKey !== scopeKey;
  const userId =
    loadState?.scopeKey === scopeKey ? loadState.userId : null;
  const isReady = !isLoading && userId !== null;
  const error =
    errorState?.scopeKey === scopeKey ? errorState.message : null;

  useEffect(() => {
    if (
      !isReady ||
      !userId ||
      loadedScopeRef.current !== scopeKey
    ) {
      return;
    }
    const snapshot = serializeMessages(messages);
    const serialized = JSON.stringify(snapshot);
    if (
      lastSavedRef.current?.scopeKey === scopeKey &&
      lastSavedRef.current.serialized === serialized
    ) {
      return;
    }

    const pendingSave = saveQueueRef.current
      .catch(() => undefined)
      .then(async () => {
        const client = createClient();
        const { error: saveError } = await client
          .from("canvas_agent_conversations")
          .upsert(
            {
              user_id: userId,
              project_id: projectId,
              scope_key: scopeKey,
              messages: snapshot,
              updated_at: new Date().toISOString(),
            },
            { onConflict: "user_id,scope_key" },
          );
        if (saveError) throw saveError;
        if (currentScopeRef.current === scopeKey) {
          lastSavedRef.current = { scopeKey, serialized };
          setErrorState(null);
        }
      })
      .catch(() => {
        if (currentScopeRef.current === scopeKey) {
          setErrorState({
            scopeKey,
            message: "Could not save this conversation. Check your connection.",
          });
        }
      });
    saveQueueRef.current = pendingSave;
  }, [isReady, messages, projectId, scopeKey, userId]);

  return {
    messages,
    setMessages,
    isLoading,
    isReady,
    error,
  };
}
