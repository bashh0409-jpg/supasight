"use client";

import { useEffect, useState } from "react";
import {
  AI_MODELS,
  AUTO_MODEL_ID,
  getAiModelSelectionLabel,
} from "@/lib/ai/models";
import { useBillingStatus } from "./sidebar/use-billing-status";
import type { CanvasAppearanceUpdate } from "@/lib/canvas-appearance";
import type {
  AgentCanvasChange,
  AgentCanvasContext,
  AgentGeneratedImage,
} from "@/lib/ai/types";
import AgentActivityOverlay from "./sidebar/AgentActivityOverlay";
import { getCanvasActivity } from "./sidebar/agent-activity";
import ChangeReviewBar from "./sidebar/ChangeReviewBar";
import ConversationPanel from "./sidebar/ConversationPanel";
import LayersSearch from "./sidebar/LayersSearch";
import PromptSuggestions from "./sidebar/PromptSuggestions";
import CreditsLimitNotice, {
  creditsAreLow,
} from "./sidebar/CreditsLimitNotice";
import PromptComposer from "./sidebar/PromptComposer";
import StylesPanel from "./sidebar/styles/StylesPanel";
import ExportPanel from "./sidebar/ExportPanel";
import { useAgentConversation } from "./sidebar/use-agent-conversation";
import { useAgentRun } from "./sidebar/use-agent-run";
import { useAgentSession } from "./sidebar/use-agent-session";
import type {
  LayerDrop,
  LayoutSettings,
  LayoutSettingsUpdate,
  AppearanceSettings,
  AutoLayoutAction,
  AutoLayoutSettings,
  PositionAction,
  PositionSettings,
  SidebarSearchResult,
} from "./sidebar/types";
import type {
  CanvasTextDecorations,
  CanvasTextRunField,
  CanvasTextTypography,
  CanvasTextTypographyUpdate,
} from "@/lib/canvas-text";
import { X } from "lucide-react";

type SidebarProps = {
  isOpen: boolean;
  projectId: string | null;
  getAgentCanvasContext: (includeWholeCanvas?: boolean) => AgentCanvasContext;
  captureCanvasPreview: () => Promise<File | null>;
  getSelectedCanvasMediaFile: () => Promise<File | null>;
  getSelectedCanvasMediaPreview: () => {
    name: string;
    previewUrl: string | null;
    file: File | null;
  } | null;
  onPreviewAgentChanges: (
    changes: AgentCanvasChange[],
    context: AgentCanvasContext,
    generatedImages: AgentGeneratedImage[],
  ) => Promise<void>;
  onKeepAgentChanges: () => Promise<string>;
  onDiscardAgentChanges: () => Promise<boolean>;
  onRestoreAgentCheckpoint: (checkpointId: string) => Promise<void>;
  rulersVisible: boolean;
  searchQuery: string;
  onSearchQueryChange: (query: string) => void;
  searchResults: SidebarSearchResult[];
  layerItems: SidebarSearchResult[];
  selectedLayerKey: string | null;
  folderName: string;
  canRenameCanvasItems: boolean;
  onSelectSearchResult: (key: string, additive?: boolean) => void;
  selectedLayerKeys?: string[];
  selectedPosition: PositionSettings | null;
  onPositionAction: (action: PositionAction) => void;
  selectedAppearance: AppearanceSettings | null;
  onUpdateAppearance: (update: CanvasAppearanceUpdate) => void;
  loadCanvasMedia?: (id: string) => Promise<Blob>;
  selectedAutoLayout: AutoLayoutSettings | null;
  onAutoLayoutAction: (action: AutoLayoutAction) => void;
  onRenameFolder: (name: string) => void;
  onRenameLayer: (key: string, name: string) => void;
  onToggleLayerLock: (key: string) => void;
  onToggleLayerVisibility: (key: string) => void;
  onLayerContextMenu: (key: string, x: number, y: number) => void;
  onMoveLayers: (keys: string[], drop: LayerDrop) => void;
  isSelectionLocked: boolean;
  selectedLayout: LayoutSettings | null;
  canvasColors: string[];
  onUpdateLayout: (update: LayoutSettingsUpdate) => void;
  onCommitLayout: () => void;
  selectedTypography: CanvasTextTypography | null;
  mixedTypography?: CanvasTextRunField[];
  sharedDecorations?: CanvasTextDecorations;
  onUpdateTypography: (update: CanvasTextTypographyUpdate) => void;
  onPreviewTypography?: (update: CanvasTextTypographyUpdate | null) => void;
};

type SidebarTab = "agent" | "layers" | "export" | "styles";

export default function Sidebar({
  isOpen,
  projectId,
  getAgentCanvasContext,
  captureCanvasPreview,
  getSelectedCanvasMediaFile,
  getSelectedCanvasMediaPreview,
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
  selectedLayerKeys,
  selectedPosition,
  onPositionAction,
  selectedAppearance,
  onUpdateAppearance,
  loadCanvasMedia,
  selectedAutoLayout,
  onAutoLayoutAction,
  onRenameFolder,
  onRenameLayer,
  onToggleLayerLock,
  onToggleLayerVisibility,
  onLayerContextMenu,
  onMoveLayers,
  isSelectionLocked,
  selectedLayout,
  canvasColors,
  onUpdateLayout,
  onCommitLayout,
  selectedTypography,
  mixedTypography,
  sharedDecorations,
  onUpdateTypography,
  onPreviewTypography,
}: SidebarProps) {
  const [activeTab, setActiveTab] = useState<SidebarTab>("agent");
  const [isBlankPanelOpen, setIsBlankPanelOpen] = useState(false);

  const conversation = useAgentConversation(projectId);
  const agentRun = useAgentRun("/api/ai");
  const { status: billingStatus, refresh: refreshBillingStatus } =
    useBillingStatus();
  const allowedModelIds =
    billingStatus == null
      ? undefined
      : billingStatus.allModels
        ? AI_MODELS.map((model) => model.id)
        : [AI_MODELS[0].id];
  const session = useAgentSession({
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
  });
  const selectedModelId = session.selectedModelId;
  const setSelectedModelId = session.setSelectedModelId;

  useEffect(() => {
    if (
      billingStatus &&
      !billingStatus.allModels &&
      selectedModelId !== AI_MODELS[0].id &&
      selectedModelId !== AUTO_MODEL_ID
    ) {
      setSelectedModelId(AUTO_MODEL_ID);
    }
  }, [billingStatus, selectedModelId, setSelectedModelId]);

  useEffect(() => {
    if (session.isGenerating) return;
    void refreshBillingStatus();
  }, [refreshBillingStatus, session.isGenerating]);

  const agentSteps = session.outgoing?.steps ?? agentRun.steps;
  const canvasActivity = session.isGenerating
    ? getCanvasActivity(agentSteps)
    : null;
  const stopAgent = session.outgoing
    ? () => void session.handlePromptAction()
    : agentRun.stop;

  const tabs: { id: SidebarTab; label: string }[] = [
    { id: "agent", label: "Agent" },
    { id: "styles", label: "Styles" },
    { id: "layers", label: "Layers" },
    { id: "export", label: "Export" },
  ];

  return (
    <>
    <AgentActivityOverlay
      active={canvasActivity !== null}
      label={canvasActivity ?? "Editing the canvas"}
      rulersVisible={rulersVisible}
      onStop={stopAgent}
    />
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
                data-canvas-text-styles={tab.id === "styles" ? "" : undefined}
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
                messages={session.visibleMessages}
                conversationReady={conversation.isReady}
                runId={session.outgoing?.message.id ?? agentRun.runId}
                status={session.outgoing ? "running" : agentRun.status}
                steps={agentSteps}
                error={session.outgoing ? undefined : agentRun.error}
                onStop={stopAgent}
                modelLabel={getAiModelSelectionLabel(session.selectedModelId)}
                canEditMessages={session.canEditMessages}
                canRetryMessages={session.canRetryMessages}
                canResendEditedMessage={session.canResendEditedMessage}
                editingMessageId={session.editingMessageId}
                editingDraft={session.editingDraft}
                editingAttachments={session.editingAttachments}
                onRemoveEditingAttachment={session.removeEditingAttachment}
                onEditMessage={session.handleEditMessage}
                onEditDraftChange={session.setEditingDraft}
                onCancelEditMessage={session.cancelMessageEdit}
                onResendEditedMessage={(messageId, content) =>
                  void session.handleResendEditedMessage(messageId, content)
                }
                onRetryMessage={(messageId) =>
                  void session.handleRetryMessage(messageId)
                }
                onRetryFailedRun={session.handleRetryFailedRun}
                canAnswerQuestions={session.canAnswerQuestions}
                onAnswerQuestions={(messageId, reply) =>
                  void session.handleAnswerQuestions(messageId, reply)
                }
                canRestoreCheckpoints={
                  session.canRetryMessages && !session.isApplyingAgentChanges
                }
                onRestoreCheckpoint={onRestoreAgentCheckpoint}
                footer={
                  billingStatus &&
                  creditsAreLow(
                    billingStatus.remainingCredits,
                    billingStatus.monthlyAllowance,
                  ) ? (
                    <CreditsLimitNotice status={billingStatus} />
                  ) : null
                }
              />

              <div className="shrink-0 p-1">
                <PromptSuggestions
                  visible={session.showSuggestions}
                  onSelect={session.setPrompt}
                />

                <ChangeReviewBar
                  changes={session.pendingProposal?.changes ?? null}
                  generatedImages={session.pendingProposal?.generatedImages ?? []}
                  isApplying={
                    session.isApplyingAgentChanges || session.isGenerating
                  }
                  onApply={() => void session.keepPendingProposal()}
                  onDiscard={() => void session.discardPendingProposal()}
                />

                {conversation.isLoading && (
                  <p role="status" className="mb-1 hidden px-2 text-[10px] text-white/60">
                    Loading saved conversation...
                  </p>
                )}
                {conversation.error && (
                  <p
                    role="alert"
                    className="mb-1 font-semibold rounded bg-red-700 px-2 py-1 text-[10px] leading-3 text-white"
                  >
                    {conversation.error}
                  </p>
                )}
                {session.agentError && (
                  <p
                    role="alert"
                    className="mb-1 rounded font-semibold bg-red-700 px-2 py-1 text-[10px] leading-3 text-white"
                  >
                    {session.agentError}
                  </p>
                )}

                <PromptComposer
                  prompt={session.prompt}
                  placeholderText={session.placeholderText}
                  attachments={session.attachments}
                  isGenerating={session.isGenerating}
                  isApplyingChanges={session.isApplyingAgentChanges}
                  conversationReady={conversation.isReady}
                  isEditingMessage={session.editingMessageId !== null}
                  selectedModelId={session.selectedModelId}
                  efforts={session.efforts}
                  allowedModelIds={allowedModelIds}
                  onModelChange={session.setSelectedModelId}
                  onEffortChange={session.setSelectedEffort}
                  onPromptChange={session.setPrompt}
                  onResetPlaceholder={session.resetPlaceholder}
                  onFilesSelected={session.addAttachments}
                  onRemoveAttachment={session.removeAttachment}
                  onPromptAction={() => void session.handlePromptAction()}
                  onOpenPanel={() => setIsBlankPanelOpen(true)}
                />
              </div>
            </>
          ))}

        {/* Styles */}
        {activeTab === "styles" && (
          <StylesPanel
            isLocked={isSelectionLocked}
            onUnlock={
              selectedLayerKey &&
              (selectedLayerKeys?.length ?? 1) === 1 &&
              layerItems.some((layer) => layer.key === selectedLayerKey && layer.locked)
                ? () => onToggleLayerLock(selectedLayerKey)
                : undefined
            }
            selectedLayout={selectedLayout}
            canvasColors={canvasColors}
            onUpdateLayout={onUpdateLayout}
            onCommitLayout={onCommitLayout}
            selectedPosition={selectedPosition}
            onPositionAction={onPositionAction}
            selectedAppearance={selectedAppearance}
            onUpdateAppearance={onUpdateAppearance}
            loadCanvasMedia={loadCanvasMedia}
            selectedAutoLayout={selectedAutoLayout}
            onAutoLayoutAction={onAutoLayoutAction}
            selectedTypography={selectedTypography}
            mixedTypography={mixedTypography}
            sharedDecorations={sharedDecorations}
            selectedLayerKey={selectedLayerKey}
            onUpdateTypography={onUpdateTypography}
            onPreviewTypography={onPreviewTypography}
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
            selectedLayerKeys={selectedLayerKeys}
            onRenameFolder={onRenameFolder}
            onRenameLayer={onRenameLayer}
            onToggleLayerLock={onToggleLayerLock}
            onToggleLayerVisibility={onToggleLayerVisibility}
            onLayerContextMenu={onLayerContextMenu}
            onMoveLayers={onMoveLayers}
            searchQuery={searchQuery}
            searchResults={searchResults}
            selectedLayerKey={selectedLayerKey}
          />
        )}
      </div>
    </aside>
    </>
  );
}
