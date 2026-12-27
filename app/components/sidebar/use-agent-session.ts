"use client";

import { useEffect, useRef, useState } from "react";
import { AI_MODELS, type AiModelId, getAiModel } from "@/lib/ai/models";
import type {
  AgentCanvasChange,
  AgentCanvasContext,
  AgentGeneratedImage,
  AgentRequest,
} from "@/lib/ai/types";
import {
  getAgentHistory,
  parseAgentResponse,
  requestsWholeCanvas,
  serializeAttachments,
} from "./agent-response";
import type { ConversationMessage } from "./types";
import { useAttachments } from "./useAttachments";
import { useAgentConversation } from "./use-agent-conversation";
import { useAgentRun } from "./use-agent-run";
import { usePromptPlaceholder } from "./usePromptPlaceholder";

type AgentConversation = ReturnType<typeof useAgentConversation>;
type AgentRun = ReturnType<typeof useAgentRun>;

export function useAgentSession({
  projectId,
  conversation,
  agentRun,
  getAgentCanvasContext,
  onPreviewAgentChanges,
  onKeepAgentChanges,
  onDiscardAgentChanges,
}: {
  projectId: string | null;
  conversation: AgentConversation;
  agentRun: AgentRun;
  getAgentCanvasContext: (includeWholeCanvas?: boolean) => AgentCanvasContext;
  onPreviewAgentChanges: (
    changes: AgentCanvasChange[],
    context: AgentCanvasContext,
    generatedImages: AgentGeneratedImage[],
  ) => Promise<void>;
  onKeepAgentChanges: () => Promise<string>;
  onDiscardAgentChanges: () => Promise<void>;
}) {
  const [prompt, setPrompt] = useState("");
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState("");
  const [isPreparing, setIsPreparing] = useState(false);
  const [selectedModelId, setSelectedModelId] = useState<AiModelId>(
    AI_MODELS[0].id,
  );
  const [pendingProposal, setPendingProposal] = useState<{
    changes: AgentCanvasChange[];
    generatedImages: AgentGeneratedImage[];
    context: AgentCanvasContext;
    messageId: string;
  } | null>(null);
  const [isApplyingAgentChanges, setIsApplyingAgentChanges] = useState(false);
  const [agentError, setAgentError] = useState<string | null>(null);

  const preparationControllerRef = useRef<AbortController | null>(null);
  const submissionLockRef = useRef(false);
  const proposalActionRef = useRef(false);

  const { attachments, addAttachments, removeAttachment } = useAttachments();
  const { messages, setMessages } = conversation;
  const isGenerating = agentRun.status === "running" || isPreparing;

  const isPromptEmpty = prompt.trim().length === 0;
  const canEditMessages =
    conversation.isReady &&
    !isGenerating &&
    !pendingProposal &&
    !editingMessageId &&
    isPromptEmpty &&
    attachments.length === 0;
  const canRetryMessages =
    conversation.isReady &&
    !isGenerating &&
    pendingProposal === null &&
    !editingMessageId &&
    isPromptEmpty &&
    attachments.length === 0;
  const canResendEditedMessage =
    conversation.isReady && !isGenerating && pendingProposal === null;
  const showSuggestions =
    conversation.isReady && messages.length === 0 && !isGenerating;

  const { placeholderText, resetPlaceholder } =
    usePromptPlaceholder(isPromptEmpty);

  const handlePromptAction = async () => {
    if (!conversation.isReady) return;
    if (agentRun.status === "running") {
      agentRun.stop();
      return;
    }
    if (isApplyingAgentChanges) return;
    if (preparationControllerRef.current) {
      preparationControllerRef.current.abort();
      return;
    }
    if (submissionLockRef.current) return;
    if (editingMessageId) return;

    const content = prompt.trim();
    if (!content && attachments.length === 0) return;

    const controller = new AbortController();
    preparationControllerRef.current = controller;
    submissionLockRef.current = true;
    setIsPreparing(true);

    try {
      const serializedAttachments = await serializeAttachments(attachments);
      if (controller.signal.aborted) return;
      if (pendingProposal && !(await keepPendingProposal())) return;
      if (controller.signal.aborted) return;

      const context = getAgentCanvasContext(requestsWholeCanvas(content));
      const model = getAiModel(selectedModelId);
      if (!model) {
        setAgentError("Choose a supported AI model.");
        return;
      }

      const request: AgentRequest = {
        modelId: selectedModelId,
        projectId,
        prompt: content,
        history: getAgentHistory(messages),
        context,
        attachments: serializedAttachments,
      };
      const userMessage: ConversationMessage = {
        id: crypto.randomUUID(),
        role: "user",
        content:
          content ||
          `Please review the attached file${attachments.length === 1 ? "" : "s"}.`,
        request,
      };

      setMessages([...messages, userMessage]);
      setAgentError(null);
      const succeeded = await agentRun.start(request, async (data) => {
        const result = parseAgentResponse(data, context);
        const assistantMessage: ConversationMessage = {
          id: crypto.randomUUID(),
          role: "assistant",
          content: result.message,
        };
        setMessages((current) => [...current, assistantMessage]);
        if (result.changes.length > 0 || result.generatedImages?.length) {
          const generatedImages = result.generatedImages ?? [];
          await onPreviewAgentChanges(result.changes, context, generatedImages);
          setPendingProposal({
            changes: result.changes,
            generatedImages,
            context,
            messageId: assistantMessage.id,
          });
        }
      });
      if (succeeded) {
        setPrompt("");
        resetPlaceholder();
        attachments.forEach(({ id }) => removeAttachment(id));
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        setAgentError(
          error instanceof Error
            ? error.message
            : "Could not read attachments or get a response from the selected model.",
        );
      }
    } finally {
      if (preparationControllerRef.current === controller) {
        preparationControllerRef.current = null;
      }
      submissionLockRef.current = false;
      setIsPreparing(false);
    }
  };

  function handleEditMessage(messageId: string) {
    if (
      !conversation.isReady ||
      isGenerating ||
      pendingProposal ||
      !isPromptEmpty ||
      attachments.length
    ) {
      return;
    }
    const message = messages.find(
      (candidate) => candidate.id === messageId && candidate.role === "user",
    );
    if (!message) return;

    const model = message.request
      ? getAiModel(message.request.modelId)
      : null;
    if (model) setSelectedModelId(model.id);
    setEditingMessageId(message.id);
    setEditingDraft(message.request?.prompt ?? message.content);
    setAgentError(null);
  }

  function cancelMessageEdit() {
    if (isGenerating) return;
    setEditingMessageId(null);
    setEditingDraft("");
  }

  async function handleResendEditedMessage(
    messageId: string,
    editedContent: string,
  ) {
    if (
      !conversation.isReady ||
      agentRun.status === "running" ||
      submissionLockRef.current ||
      pendingProposal
    ) {
      return;
    }
    const messageIndex = messages.findIndex(
      (candidate) =>
        candidate.id === messageId && candidate.role === "user",
    );
    if (messageIndex < 0) return;

    const originalMessage = messages[messageIndex];
    const originalRequest = originalMessage.request;
    const modelId = originalRequest?.modelId ?? selectedModelId;
    const model = getAiModel(modelId);
    if (!model) {
      setAgentError("Choose a supported AI model.");
      return;
    }

    const previousMessages = messages.slice(0, messageIndex);
    const context = originalRequest?.context ?? getAgentCanvasContext();
    const request: AgentRequest = {
      modelId: model.id,
      projectId: originalRequest?.projectId ?? projectId,
      prompt: editedContent.trim(),
      history: getAgentHistory(previousMessages),
      context,
      attachments: originalRequest?.attachments ?? [],
    };
    const userMessage: ConversationMessage = {
      id: originalMessage.id,
      role: "user",
      content:
        request.prompt ||
        `Please review the attached file${request.attachments.length === 1 ? "" : "s"}.`,
      request,
    };

    setEditingDraft(editedContent);
    setSelectedModelId(model.id);
    setAgentError(null);
    submissionLockRef.current = true;

    try {
      await agentRun.start(request, async (data) => {
        const result = parseAgentResponse(data, context);
        const assistantMessage: ConversationMessage = {
          id: crypto.randomUUID(),
          role: "assistant",
          content: result.message,
        };
        setMessages([...previousMessages, userMessage, assistantMessage]);
        setEditingMessageId(null);
        setEditingDraft("");
        if (result.changes.length > 0 || result.generatedImages?.length) {
          const generatedImages = result.generatedImages ?? [];
          await onPreviewAgentChanges(
            result.changes,
            context,
            generatedImages,
          );
          setPendingProposal({
            changes: result.changes,
            generatedImages,
            context,
            messageId: assistantMessage.id,
          });
        }
      });
    } catch (error) {
      setAgentError(
        error instanceof Error
          ? error.message
          : "Could not resend the edited message.",
      );
    } finally {
      submissionLockRef.current = false;
    }
  }

  async function handleRetryMessage(messageId: string) {
    if (
      !conversation.isReady ||
      agentRun.status === "running" ||
      submissionLockRef.current ||
      pendingProposal ||
      editingMessageId ||
      !isPromptEmpty ||
      attachments.length > 0
    ) {
      return;
    }
    const targetIndex = messages.findIndex((message) => message.id === messageId);
    if (targetIndex < 0) return;

    let userIndex = targetIndex;
    if (messages[targetIndex].role === "assistant") {
      userIndex -= 1;
      while (userIndex >= 0 && messages[userIndex].role !== "user") {
        userIndex -= 1;
      }
    }
    const savedRequest =
      userIndex >= 0 ? messages[userIndex].request : undefined;
    if (!savedRequest) {
      setAgentError("This message can't be retried. Edit and resend its prompt.");
      return;
    }
    const request = {
      ...savedRequest,
      history: getAgentHistory(messages.slice(0, userIndex)),
    };

    const model = getAiModel(request.modelId);
    if (model) setSelectedModelId(model.id);
    setAgentError(null);
    submissionLockRef.current = true;

    try {
      await agentRun.start(request, async (data) => {
        const result = parseAgentResponse(data, request.context);
        const assistantMessage: ConversationMessage = {
          id: crypto.randomUUID(),
          role: "assistant",
          content: result.message,
        };
        setMessages([
          ...messages.slice(0, userIndex + 1),
          assistantMessage,
        ]);
        if (result.changes.length > 0 || result.generatedImages?.length) {
          const generatedImages = result.generatedImages ?? [];
          await onPreviewAgentChanges(
            result.changes,
            request.context,
            generatedImages,
          );
          setPendingProposal({
            changes: result.changes,
            generatedImages,
            context: request.context,
            messageId: assistantMessage.id,
          });
        }
      });
    } catch (error) {
      setAgentError(
        error instanceof Error
          ? error.message
          : "Could not retry the selected model response.",
      );
    } finally {
      submissionLockRef.current = false;
    }
  }

  async function keepPendingProposal() {
    if (!pendingProposal || proposalActionRef.current) return false;
    proposalActionRef.current = true;
    setAgentError(null);
    setIsApplyingAgentChanges(true);
    try {
      const checkpointId = await onKeepAgentChanges();
      setMessages((current) =>
        current.map((message) =>
          message.id === pendingProposal.messageId
            ? { ...message, checkpointId }
            : message,
        ),
      );
      setPendingProposal(null);
      return true;
    } catch (error) {
      setAgentError(
        error instanceof Error
          ? error.message
          : "Could not apply the proposed canvas changes.",
      );
      return false;
    } finally {
      proposalActionRef.current = false;
      setIsApplyingAgentChanges(false);
    }
  }

  async function discardPendingProposal() {
    if (!pendingProposal || proposalActionRef.current) return;
    proposalActionRef.current = true;
    setAgentError(null);
    setIsApplyingAgentChanges(true);
    try {
      await onDiscardAgentChanges();
      setPendingProposal(null);
    } catch (error) {
      setAgentError(
        error instanceof Error
          ? error.message
          : "Could not decline the proposed canvas changes.",
      );
    } finally {
      proposalActionRef.current = false;
      setIsApplyingAgentChanges(false);
    }
  }

  useEffect(
    () => () => {
      preparationControllerRef.current?.abort();
    },
    [],
  );

  return {
    prompt,
    setPrompt,
    editingMessageId,
    editingDraft,
    setEditingDraft,
    selectedModelId,
    setSelectedModelId,
    pendingProposal,
    isApplyingAgentChanges,
    agentError,
    attachments,
    addAttachments,
    removeAttachment,
    isGenerating,
    canEditMessages,
    canRetryMessages,
    canResendEditedMessage,
    showSuggestions,
    placeholderText,
    resetPlaceholder,
    handlePromptAction,
    handleEditMessage,
    cancelMessageEdit,
    handleResendEditedMessage,
    handleRetryMessage,
    keepPendingProposal,
    discardPendingProposal,
  };
}
