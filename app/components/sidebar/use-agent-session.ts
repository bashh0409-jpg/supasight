"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AUTO_MODEL_ID,
  getAiEffort,
  getAiModel,
  isAiModelSelectionId,
  type AiEffort,
  type AiModelId,
  type AiModelSelectionId,
} from "@/lib/ai/models";
import type {
  AgentAttachment,
  AgentCanvasChange,
  AgentCanvasContext,
  AgentGeneratedImage,
  AgentRequest,
} from "@/lib/ai/types";
import { MAX_AGENT_ATTACHMENTS } from "@/lib/ai/agent-request";
import {
  getAgentHistory,
  getUserAttachments,
  parseAgentResponse,
  requestsWholeCanvas,
  serializeAttachments,
} from "./agent-response";
import type { AgentStep } from "./agent-types";
import type { ConversationMessage } from "./types";
import { useAttachments } from "./useAttachments";
import { useAgentConversation } from "./use-agent-conversation";
import { useAgentRun } from "./use-agent-run";
import { usePromptPlaceholder } from "./usePromptPlaceholder";

function untilAborted<T>(promise: Promise<T>, signal: AbortSignal) {
  return new Promise<T | null>((resolve, reject) => {
    const abort = () => resolve(null);
    if (signal.aborted) return abort();
    signal.addEventListener("abort", abort, { once: true });
    promise.then(resolve, reject).finally(() => signal.removeEventListener("abort", abort));
  });
}

type AgentConversation = ReturnType<typeof useAgentConversation>;
type AgentRun = ReturnType<typeof useAgentRun>;

export function useAgentSession({
  projectId,
  conversation,
  agentRun,
  getAgentCanvasContext,
  captureCanvasPreview,
  getSelectedCanvasMediaFile,
  getSelectedCanvasMediaPreview,
  selectedLayerKey,
  onPreviewAgentChanges,
  onKeepAgentChanges,
  onDiscardAgentChanges,
}: {
  projectId: string | null;
  conversation: AgentConversation;
  agentRun: AgentRun;
  getAgentCanvasContext: (includeWholeCanvas?: boolean) => AgentCanvasContext;
  captureCanvasPreview: () => Promise<File | null>;
  getSelectedCanvasMediaFile: () => Promise<File | null>;
  getSelectedCanvasMediaPreview: () => {
    name: string;
    previewUrl: string | null;
    file: File | null;
  } | null;
  selectedLayerKey: string | null;
  onPreviewAgentChanges: (
    changes: AgentCanvasChange[],
    context: AgentCanvasContext,
    generatedImages: AgentGeneratedImage[],
  ) => Promise<void>;
  onKeepAgentChanges: () => Promise<string>;
  onDiscardAgentChanges: () => Promise<boolean>;
}) {
  const [prompt, setPrompt] = useState("");
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState("");
  const [editingAttachments, setEditingAttachments] = useState<AgentAttachment[]>([]);
  const removeEditingAttachment = useCallback((attachment: AgentAttachment) => {
    setEditingAttachments((current) => current.filter((item) => item !== attachment));
  }, []);
  const [isPreparing, setIsPreparing] = useState(false);
  const [outgoing, setOutgoing] = useState<{
    message: ConversationMessage;
    steps: AgentStep[];
  } | null>(null);
  const [selectedModelId, setSelectedModelId] = useState<AiModelSelectionId>(
    AUTO_MODEL_ID,
  );
  const [efforts, setEfforts] = useState<Partial<Record<AiModelId, AiEffort>>>({});
  const selectedModel = getAiModel(selectedModelId);
  const selectedEffort = selectedModel
    ? getAiEffort(selectedModel, efforts[selectedModel.id])
    : null;
  const [pendingProposal, setPendingProposal] = useState<{
    changes: AgentCanvasChange[];
    generatedImages: AgentGeneratedImage[];
    context: AgentCanvasContext;
    messageId: string;
  } | null>(null);
  const [isApplyingAgentChanges, setIsApplyingAgentChanges] = useState(false);
  const [agentError, setAgentError] = useState<string | null>(null);
  const [lastRunMessageId, setLastRunMessageId] = useState<string | null>(null);

  const preparationControllerRef = useRef<AbortController | null>(null);
  const submissionLockRef = useRef(false);
  const proposalActionRef = useRef(false);
  const dismissedSelectionKeyRef = useRef<string | null>(null);
  const selectedLayerKeyRef = useRef(selectedLayerKey);
  const getSelectedCanvasMediaFileRef = useRef(getSelectedCanvasMediaFile);
  const getSelectedCanvasMediaPreviewRef = useRef(getSelectedCanvasMediaPreview);
  const captureCanvasPreviewRef = useRef(captureCanvasPreview);
  const selectionLoadPromiseRef = useRef<Promise<File | null> | null>(null);
  selectedLayerKeyRef.current = selectedLayerKey;
  getSelectedCanvasMediaFileRef.current = getSelectedCanvasMediaFile;
  getSelectedCanvasMediaPreviewRef.current = getSelectedCanvasMediaPreview;
  captureCanvasPreviewRef.current = captureCanvasPreview;

  const {
    attachments,
    addAttachments,
    removeAttachment: removeAttachmentInternal,
    setSelectionAttachment,
    setSelectionPreview,
    clearUserAttachments,
  } = useAttachments();
  const { messages, setMessages } = conversation;
  const isGenerating = agentRun.status === "running" || isPreparing;
  const visibleMessages = useMemo(
    () => (outgoing ? [...messages, outgoing.message] : messages),
    [messages, outgoing],
  );
  const hasUserAttachments = attachments.some(
    (attachment) => attachment.source !== "selection",
  );

  const isPromptEmpty = prompt.trim().length === 0;
  const canEditMessages =
    conversation.isReady &&
    !isGenerating &&
    !pendingProposal &&
    !editingMessageId &&
    isPromptEmpty &&
    !hasUserAttachments;
  const canRetryMessages =
    conversation.isReady &&
    !isGenerating &&
    pendingProposal === null &&
    !editingMessageId &&
    isPromptEmpty &&
    !hasUserAttachments;
  const canResendEditedMessage =
    conversation.isReady && !isGenerating && pendingProposal === null;
  const showSuggestions =
    conversation.isReady && messages.length === 0 && !isGenerating;

  const { placeholderText, resetPlaceholder } =
    usePromptPlaceholder(isPromptEmpty);

  const setSelectedEffort = (effort: AiEffort) => {
    if (!selectedModel) return;
    setEfforts((current) => ({ ...current, [selectedModel.id]: effort }));
  };

  function restoreModel({ modelId, effort }: Pick<AgentRequest, "modelId" | "effort">) {
    if (!isAiModelSelectionId(modelId)) return;
    setSelectedModelId(modelId);
    if (effort) setEfforts((current) => ({ ...current, [modelId]: effort }));
  }

  const submitPrompt = async (contentOverride?: string) => {
    const answering = contentOverride !== undefined;
    if (!conversation.isReady) return;
    if (agentRun.status === "running") {
      if (!answering) agentRun.stop();
      return;
    }
    if (isApplyingAgentChanges) return;
    if (preparationControllerRef.current) {
      if (!answering) preparationControllerRef.current.abort();
      return;
    }
    if (submissionLockRef.current) return;
    if (editingMessageId) return;

    const content = (contentOverride ?? prompt).trim();
    if (!content && (answering || attachments.length === 0)) return;

    if (!isAiModelSelectionId(selectedModelId)) {
      setAgentError("Choose a supported AI model.");
      return;
    }

    const controller = new AbortController();
    preparationControllerRef.current = controller;
    submissionLockRef.current = true;
    setIsPreparing(true);

    const selectionAttachment = attachments.find(
      (attachment) => attachment.source === "selection",
    );
    const userAttachments = answering
      ? []
      : attachments.filter((attachment) => attachment.source !== "selection");
    const outgoingMessage: ConversationMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content:
        content ||
        `Please review the attached file${attachments.length === 1 ? "" : "s"}.`,
      createdAt: new Date().toISOString(),
    };
    // Clearing the prompt box revokes its previews, so the message needs its own.
    const sentPreviewUrls: string[] = [];
    const sentAttachments = [
      ...(selectionAttachment ? [selectionAttachment] : []),
      ...userAttachments,
    ].map(({ file, previewUrl, source }) => {
      if (!previewUrl || source === "selection") {
        return { name: file.name, previewUrl };
      }
      const sentPreviewUrl = URL.createObjectURL(file);
      sentPreviewUrls.push(sentPreviewUrl);
      return { name: file.name, previewUrl: sentPreviewUrl };
    });
    setOutgoing({
      message: { ...outgoingMessage, attachments: sentAttachments },
      steps: [
        {
          id: `${outgoingMessage.id}-prepare`,
          kind: "context",
          title: "Capturing the canvas",
          content: "",
          status: "running",
          startedAt: Date.now(),
        },
      ],
    });
    if (!answering) {
      setPrompt("");
      resetPlaceholder();
      clearUserAttachments();
    }
    setAgentError(null);

    let messageAdded = false;
    try {
      // Let the sent message paint before capturing the canvas.
      await new Promise((resolve) => setTimeout(resolve, 0));
      if (controller.signal.aborted) return;

      let selectionFile =
        selectionAttachment && !selectionAttachment.pending
          ? selectionAttachment.file
          : null;

      let canvasPreview: File | null = null;
      try {
        canvasPreview = await untilAborted(
          captureCanvasPreviewRef.current(),
          controller.signal,
        );
        if (controller.signal.aborted) return;
      } catch (error) {
        throw error instanceof Error
          ? error
          : new Error("Could not capture the canvas for the agent.");
      }

      if (
        selectedLayerKeyRef.current?.startsWith("image:") &&
        dismissedSelectionKeyRef.current !== selectedLayerKeyRef.current &&
        !selectionFile
      ) {
        selectionFile =
          (await untilAborted(
            selectionLoadPromiseRef.current ?? getSelectedCanvasMediaFileRef.current(),
            controller.signal,
          )) ?? null;
        if (controller.signal.aborted) return;
      }

      const filesToSend = [
        ...(canvasPreview ? [{ file: canvasPreview }] : []),
        ...(selectionFile ? [{ file: selectionFile }] : []),
        ...userAttachments.map(({ file }) => ({ file })),
      ].slice(0, MAX_AGENT_ATTACHMENTS);

      const serializedAttachments = await serializeAttachments(filesToSend);
      if (controller.signal.aborted) return;
      if (pendingProposal && !(await keepPendingProposal())) return;
      if (controller.signal.aborted) return;

      const context = getAgentCanvasContext(requestsWholeCanvas(content));

      const request: AgentRequest = {
        modelId: selectedModelId,
        ...(selectedEffort ? { effort: selectedEffort } : {}),
        projectId,
        prompt: content,
        history: getAgentHistory(messages),
        context,
        attachments: serializedAttachments,
      };
      const userMessage: ConversationMessage = { ...outgoingMessage, request };

      setMessages((current) => [...current, userMessage]);
      messageAdded = true;
      setLastRunMessageId(userMessage.id);
      setOutgoing(null);
      await agentRun.start(request, async (data) => {
        const result = parseAgentResponse(data, context);
        const assistantMessage: ConversationMessage = {
          id: crypto.randomUUID(),
          role: "assistant",
          content: result.message,
          ...(result.questions?.length ? { questions: result.questions } : {}),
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
      setOutgoing(null);
      sentPreviewUrls.forEach((url) => URL.revokeObjectURL(url));
      setIsPreparing(false);
      // Once the message is in the conversation, it can be retried or edited there.
      if (!messageAdded && !answering) {
        setPrompt((current) => current || prompt);
        if (userAttachments.length > 0) {
          addAttachments(userAttachments.map(({ file }) => file));
        }
      }
    }
  };

  const handlePromptAction = () => submitPrompt();

  const handleAnswerQuestions = (messageId: string, reply: string) => {
    const latest = messages.at(-1);
    if (!latest || latest.id !== messageId || latest.role !== "assistant" || !latest.questions?.length) {
      return;
    }
    void submitPrompt(reply);
  };

  function handleEditMessage(messageId: string) {
    if (
      !conversation.isReady ||
      isGenerating ||
      pendingProposal ||
      !isPromptEmpty ||
      hasUserAttachments
    ) {
      return;
    }
    const message = messages.find(
      (candidate) => candidate.id === messageId && candidate.role === "user",
    );
    if (!message) return;

    if (message.request) restoreModel(message.request);
    setEditingMessageId(message.id);
    setEditingDraft(message.request?.prompt ?? message.content);
    setEditingAttachments(message.request?.attachments ?? []);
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
    const effort = originalRequest ? originalRequest.effort : selectedEffort;
    if (!isAiModelSelectionId(modelId)) {
      setAgentError("Choose a supported AI model.");
      return;
    }

    const previousMessages = messages.slice(0, messageIndex);
    const context = getAgentCanvasContext(originalRequest?.context.scope === "canvas");
    const request: AgentRequest = {
      modelId,
      ...(effort ? { effort } : {}),
      projectId: originalRequest?.projectId ?? projectId,
      prompt: editedContent.trim(),
      history: getAgentHistory(previousMessages),
      context,
      attachments: editingAttachments,
    };
    const userMessage: ConversationMessage = {
      id: originalMessage.id,
      role: "user",
      content:
        request.prompt ||
        `Please review the attached file${getUserAttachments(request.attachments).length === 1 ? "" : "s"}.`,
      createdAt: new Date().toISOString(),
      request,
    };

    setEditingDraft(editedContent);
    setSelectedModelId(modelId);
    setLastRunMessageId(originalMessage.id);
    setAgentError(null);
    submissionLockRef.current = true;

    try {
      await agentRun.start(request, async (data) => {
        const result = parseAgentResponse(data, context);
        const assistantMessage: ConversationMessage = {
          id: crypto.randomUUID(),
          role: "assistant",
          content: result.message,
          ...(result.questions?.length ? { questions: result.questions } : {}),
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

  async function handleRetryMessage(messageId: string, useSelectedModel = false) {
    if (
      !conversation.isReady ||
      agentRun.status === "running" ||
      submissionLockRef.current ||
      pendingProposal ||
      editingMessageId ||
      !isPromptEmpty ||
      hasUserAttachments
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
    const request: AgentRequest = {
      ...savedRequest,
      ...(useSelectedModel
        ? { modelId: selectedModelId, effort: selectedEffort ?? undefined }
        : {}),
      history: getAgentHistory(messages.slice(0, userIndex)),
    };

    restoreModel(request);
    setLastRunMessageId(messages[userIndex].id);
    setAgentError(null);
    submissionLockRef.current = true;

    try {
      await agentRun.start(request, async (data) => {
        const result = parseAgentResponse(data, request.context);
        const assistantMessage: ConversationMessage = {
          id: crypto.randomUUID(),
          role: "assistant",
          content: result.message,
          ...(result.questions?.length ? { questions: result.questions } : {}),
        };
        setMessages([
          ...messages.slice(0, userIndex),
          { ...messages[userIndex], request },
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

  /** Retries the failed run with the model and effort chosen now. */
  function handleRetryFailedRun() {
    if (lastRunMessageId) void handleRetryMessage(lastRunMessageId, true);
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
      if (await onDiscardAgentChanges()) setPendingProposal(null);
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

  const removeAttachment = (id: string) => {
    const attachment = attachments.find((item) => item.id === id);
    if (attachment?.source === "selection") {
      dismissedSelectionKeyRef.current = selectedLayerKeyRef.current;
    }
    removeAttachmentInternal(id);
  };

  useEffect(() => {
    dismissedSelectionKeyRef.current = null;
    let cancelled = false;

    if (!selectedLayerKey?.startsWith("image:")) {
      selectionLoadPromiseRef.current = null;
      setSelectionAttachment(null);
      return;
    }

    const preview = getSelectedCanvasMediaPreviewRef.current();
    if (preview?.file) {
      selectionLoadPromiseRef.current = Promise.resolve(preview.file);
      setSelectionAttachment(preview.file);
      return;
    }
    if (preview) {
      setSelectionPreview(preview.name, preview.previewUrl);
    }

    const loadPromise = getSelectedCanvasMediaFileRef.current();
    selectionLoadPromiseRef.current = loadPromise;
    void loadPromise
      .then((file) => {
        if (cancelled) return;
        if (dismissedSelectionKeyRef.current === selectedLayerKey) return;
        setSelectionAttachment(file);
      })
      .catch(() => {
        if (!cancelled) setSelectionAttachment(null);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedLayerKey, setSelectionAttachment, setSelectionPreview]);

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
    editingAttachments,
    removeEditingAttachment,
    selectedModelId,
    setSelectedModelId,
    efforts,
    setSelectedEffort,
    pendingProposal,
    isApplyingAgentChanges,
    agentError,
    attachments,
    addAttachments,
    removeAttachment,
    isGenerating,
    outgoing,
    visibleMessages,
    canEditMessages,
    canRetryMessages,
    canResendEditedMessage,
    showSuggestions,
    placeholderText,
    resetPlaceholder,
    handlePromptAction,
    handleAnswerQuestions,
    canAnswerQuestions:
      conversation.isReady &&
      !isGenerating &&
      pendingProposal === null &&
      !editingMessageId,
    handleEditMessage,
    cancelMessageEdit,
    handleResendEditedMessage,
    handleRetryMessage,
    handleRetryFailedRun,
    keepPendingProposal,
    discardPendingProposal,
  };
}
