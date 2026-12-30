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
import {
  CLIENT_MAX_AGENT_ATTACHMENT_BYTES,
  MAX_AGENT_PROMPT_LENGTH,
  parseAgentAttachments,
  parseAgentCanvasContext,
  parseAgentHistory,
} from "@/lib/ai/agent-request";
import {
  getAiModel,
  isAiEffort,
  isAiModelSelectionId,
} from "@/lib/ai/models";
import { createClient } from "@/lib/supabase/client";
import type { AgentRequest } from "@/lib/ai/types";
import { parseAgentQuestions } from "@/lib/ai/validation";
import { getUserAttachments } from "./agent-response";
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parseSavedRequest(value: unknown, projectId: string | null) {
  const modelId =
    isRecord(value) &&
    typeof value.modelId === "string" &&
    isAiModelSelectionId(value.modelId)
      ? value.modelId
      : null;
  if (
    !isRecord(value) ||
    !modelId ||
    value.projectId !== projectId ||
    typeof value.prompt !== "string" ||
    value.prompt.length > MAX_AGENT_PROMPT_LENGTH
  ) {
    return null;
  }
  const history = parseAgentHistory(value.history);
  const context = parseAgentCanvasContext(value.context);
  const attachments = parseAgentAttachments(
    value.attachments,
    CLIENT_MAX_AGENT_ATTACHMENT_BYTES,
  );
  if (!history || !context || !attachments) return null;
  const model = getAiModel(modelId);
  return {
    modelId,
    ...(model && isAiEffort(model, value.effort)
      ? { effort: value.effort }
      : {}),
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
    const questions =
      item.role === "assistant" ? parseAgentQuestions(item.questions) : [];
    messages.push({
      id: item.id,
      role: item.role,
      content: item.content,
      ...(typeof item.createdAt === "string" &&
      !Number.isNaN(Date.parse(item.createdAt))
        ? { createdAt: item.createdAt }
        : {}),
      ...(request ? { request } : {}),
      ...(questions && questions.length > 0 ? { questions } : {}),
    });
  }
  return messages;
}

function serializeMessages(messages: ConversationMessage[]) {
  // Every save sends the whole conversation, and canvas snapshots are most of
  // its size, so only the latest request keeps its snapshot.
  const latestRequestId = messages.findLast((message) => message.request)?.id;
  return messages.map((message) => {
    const savedMessage: ConversationMessage = { ...message };
    delete savedMessage.checkpointId;
    if (savedMessage.request) {
      const { attachments } = savedMessage.request;
      savedMessage.request = {
        ...savedMessage.request,
        history: [],
        attachments:
          message.id === latestRequestId
            ? attachments
            : getUserAttachments(attachments),
      };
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
      .catch((saveError: unknown) => {
        console.error("Could not save the conversation.", saveError);
        if (currentScopeRef.current === scopeKey) {
          setErrorState({
            scopeKey,
            message:
              "Could not save this conversation. The app will try again after your next message.",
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
