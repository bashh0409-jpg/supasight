"use client";

import { useEffect, useRef, useState } from "react";
import { AI_MODELS, type AiModelId, getAiModel } from "@/lib/ai/models";
import type {
  AgentAttachment,
  AgentCanvasChange,
  AgentCanvasContext,
  AgentGeneratedImage,
  AgentRequest,
  AgentResponse,
} from "@/lib/ai/types";
import ChangeReviewBar from "./sidebar/ChangeReviewBar";
import ConversationPanel from "./sidebar/ConversationPanel";
import LayersSearch from "./sidebar/LayersSearch";
import PromptSuggestions from "./sidebar/PromptSuggestions";
import PromptComposer from "./sidebar/PromptComposer";
import StylesPanel from "./sidebar/styles/StylesPanel";
import ExportPanel from "./sidebar/ExportPanel";
import { useAttachments } from "./sidebar/useAttachments";
import { useAgentConversation } from "./sidebar/use-agent-conversation";
import { useAgentRun } from "./sidebar/use-agent-run";
import { usePromptPlaceholder } from "./sidebar/usePromptPlaceholder";
import type {
  ConversationMessage,
  LayoutSettings,
  LayoutSettingsUpdate,
  SidebarSearchResult,
} from "./sidebar/types";
import { X } from "lucide-react";

const MAX_AGENT_ATTACHMENTS = 8;
const MAX_AGENT_ATTACHMENT_BYTES = 4 * 1024 * 1024;
const MAX_AGENT_HISTORY_MESSAGES = 12;
const AGENT_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);
const AGENT_TEXT_TYPES = new Set([
  "text/plain",
  "text/markdown",
  "text/csv",
  "application/json",
]);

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

async function serializeAttachments(
  attachments: { file: File }[],
): Promise<AgentAttachment[]> {
  if (attachments.length > MAX_AGENT_ATTACHMENTS) {
    throw new Error(`Attach no more than ${MAX_AGENT_ATTACHMENTS} files.`);
  }

  let totalBytes = 0;
  const serialized: AgentAttachment[] = [];
  for (const { file } of attachments) {
    totalBytes += file.size;
    if (totalBytes > MAX_AGENT_ATTACHMENT_BYTES) {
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
    } else if (AGENT_TEXT_TYPES.has(mediaType) && file.size <= 100_000) {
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

function parseAgentResponse(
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

function requestsWholeCanvas(prompt: string) {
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

function getAgentHistory(messages: ConversationMessage[]) {
  return messages
    .slice(-MAX_AGENT_HISTORY_MESSAGES)
    .map(({ role, content }) => ({ role, content }));
}

type SidebarProps = {
  isOpen: boolean;
  projectId: string | null;
  getAgentCanvasContext: (includeWholeCanvas?: boolean) => AgentCanvasContext;
  onPreviewAgentChanges: (
    changes: AgentCanvasChange[],
    context: AgentCanvasContext,
    generatedImages: AgentGeneratedImage[],
  ) => Promise<void>;
  onKeepAgentChanges: () => Promise<string>;
  onDiscardAgentChanges: () => Promise<void>;
  onRestoreAgentCheckpoint: (checkpointId: string) => Promise<void>;
  rulersVisible: boolean;
  searchQuery: string;
  onSearchQueryChange: (query: string) => void;
  searchResults: SidebarSearchResult[];
  layerItems: SidebarSearchResult[];
  selectedLayerKey: string | null;
  folderName: string;
  canRenameCanvasItems: boolean;
  onSelectSearchResult: (key: string) => void;
  onRenameFolder: (name: string) => void;
  onRenameLayer: (key: string, name: string) => void;
  selectedLayout: LayoutSettings | null;
  canvasColors: string[];
  onUpdateLayout: (update: LayoutSettingsUpdate) => void;
  onCommitLayout: () => void;
};

type SidebarTab = "agent" | "layers" | "export" | "styles";

export default function Sidebar({
  isOpen,
  projectId,
  getAgentCanvasContext,
  onPreviewAgentChanges,
  onKeepAgentChanges,
  onDiscardAgentChanges,
  onRestoreAgentCheckpoint,
  rulersVisible,
  searchQuery,
  onSearchQueryChange,
  searchResults,
  layerItems,
  selectedLayerKey,
  folderName,
  canRenameCanvasItems,
  onSelectSearchResult,
  onRenameFolder,
  onRenameLayer,
  selectedLayout,
  canvasColors,
  onUpdateLayout,
  onCommitLayout,
}: SidebarProps) {
  const [activeTab, setActiveTab] = useState<SidebarTab>("agent");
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
  const [isBlankPanelOpen, setIsBlankPanelOpen] = useState(false);

  const preparationControllerRef = useRef<AbortController | null>(null);
  const submissionLockRef = useRef(false);
  const proposalActionRef = useRef(false);

  const { attachments, addAttachments, removeAttachment } = useAttachments();
  const conversation = useAgentConversation(projectId);
  const { messages, setMessages } = conversation;
  const agentRun = useAgentRun("/api/ai");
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

  const tabs: { id: SidebarTab; label: string }[] = [
    { id: "agent", label: "Agent" },
    { id: "styles", label: "Styles" },
    { id: "layers", label: "Layers" },
    { id: "export", label: "Export" },
  ];

  return (
    <aside
      id="canvas-sidebar"
      className={`pointer-events-none absolute bottom-15 left-0 top-15 z-[1] flex w-80 ${
        rulersVisible ? "pl-4" : "pl-2"
      } text-white transition-[translate,padding] duration-300 ease-out ${
        isOpen ? "translate-x-0" : "-translate-x-full pointer-events-none"
      }`}
    >
      <div className="pointer-events-auto flex h-full w-full flex-col overflow-hidden rounded-xl bg-[#333] p-1">
        {/* Tab navigation */}
        <div className="flex w-full shrink-0 items-center justify-between p-1  text-[10px] font-semibold uppercase tracking-tight text-[#999]">
          <div className="flex gap-1">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                aria-pressed={activeTab === tab.id}
                className={`flex h-6 items-center  font-semibold font-mono  uppercase justify-center rounded px-2 transition-colors duration-200 ${
                  activeTab === tab.id
                    ? "bg-white/10 text-white"
                    : "hover:bg-white/10 hover:text-white"
                }`}
                onClick={() => {
                  setActiveTab(tab.id);
                  setIsBlankPanelOpen(false);
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Agent */}
        {activeTab === "agent" &&
          (isBlankPanelOpen ? (
            <div className="relative  flex min-h-0 flex-1">
              <div className="absolute p-1 rounded-full bottom-3 left-1/2 flex w-fit -translate-x-1/2 items-center justify-center bg-white text-[10px] font-semibold text-white/70">
                <button
                  type="button"
                  onClick={() => setIsBlankPanelOpen(false)}
                  className="rounded-full bg-black p-1 text-xs font-semibold text-white/80 transition-colors hover:bg-black/60 hover:text-white"
                >
                  <X size={14} />
                </button>
                <div className="w-10" />
              </div>
            </div>
          ) : (
            <>
              <ConversationPanel
                messages={messages}
                runId={agentRun.runId}
                status={agentRun.status}
                steps={agentRun.steps}
                error={agentRun.error}
                onStop={agentRun.stop}
                modelLabel={getAiModel(selectedModelId)?.label ?? "AI"}
                canEditMessages={canEditMessages}
                canRetryMessages={canRetryMessages}
                canResendEditedMessage={canResendEditedMessage}
                editingMessageId={editingMessageId}
                editingDraft={editingDraft}
                onEditMessage={handleEditMessage}
                onEditDraftChange={setEditingDraft}
                onCancelEditMessage={cancelMessageEdit}
                onResendEditedMessage={(messageId, content) =>
                  void handleResendEditedMessage(messageId, content)
                }
                onRetryMessage={(messageId) =>
                  void handleRetryMessage(messageId)
                }
                canRestoreCheckpoints={
                  canRetryMessages && !isApplyingAgentChanges
                }
                onRestoreCheckpoint={onRestoreAgentCheckpoint}
              />

              <div className="shrink-0 p-1">
                <PromptSuggestions
                  visible={showSuggestions}
                  onSelect={setPrompt}
                />

                <ChangeReviewBar
                  changes={pendingProposal?.changes ?? null}
                  generatedImages={pendingProposal?.generatedImages ?? []}
                  isApplying={isApplyingAgentChanges || isGenerating}
                  onApply={() => void keepPendingProposal()}
                  onDiscard={() => void discardPendingProposal()}
                />

                {conversation.isLoading && (
                  <p role="status" className="mb-1 hidden px-2 text-[10px] text-white/60">
                    Loading saved conversation...
                  </p>
                )}
                {conversation.error && (
                  <p
                    role="alert"
                    className="mb-1 rounded bg-red-700 px-2 py-1 text-[10px] leading-3 text-white"
                  >
                    {conversation.error}
                  </p>
                )}
                {agentError && (
                  <p
                    role="alert"
                    className="mb-1 rounded font-semibold bg-red-700 px-2 py-1 text-[10px] leading-3 text-white"
                  >
                    {agentError}
                  </p>
                )}

                <PromptComposer
                  prompt={prompt}
                  placeholderText={placeholderText}
                  attachments={attachments}
                  isGenerating={isGenerating}
                  isApplyingChanges={isApplyingAgentChanges}
                  conversationReady={conversation.isReady}
                  isEditingMessage={editingMessageId !== null}
                  selectedModelId={selectedModelId}
                  onModelChange={setSelectedModelId}
                  onPromptChange={setPrompt}
                  onResetPlaceholder={resetPlaceholder}
                  onFilesSelected={addAttachments}
                  onRemoveAttachment={removeAttachment}
                  onPromptAction={() => void handlePromptAction()}
                  onOpenPanel={() => setIsBlankPanelOpen(true)}
                />
              </div>
            </>
          ))}

        {/* Styles */}
        {activeTab === "styles" && (
          <StylesPanel
            selectedLayout={selectedLayout}
            canvasColors={canvasColors}
            onUpdateLayout={onUpdateLayout}
            onCommitLayout={onCommitLayout}
          />
        )}

        {/* Export */}
        {activeTab === "export" && (
          <ExportPanel
            key={selectedLayerKey ?? "no-selection"}
            layerItems={layerItems}
            selectedLayerKey={selectedLayerKey}
          />
        )}

        {/* Layers */}
        {activeTab === "layers" && isOpen && (
          <LayersSearch
            canRename={canRenameCanvasItems}
            folderName={folderName}
            layerItems={layerItems}
            onSearchQueryChange={onSearchQueryChange}
            onSelectSearchResult={onSelectSearchResult}
            onRenameFolder={onRenameFolder}
            onRenameLayer={onRenameLayer}
            searchQuery={searchQuery}
            searchResults={searchResults}
            selectedLayerKey={selectedLayerKey}
          />
        )}
      </div>
    </aside>
  );
}
