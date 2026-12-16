"use client";

import { useEffect, useRef, useState } from "react";
import ChangeReviewBar from "./sidebar/ChangeReviewBar";
import ConversationPanel from "./sidebar/ConversationPanel";
import LayersSearch from "./sidebar/LayersSearch";
import PromptSuggestions from "./sidebar/PromptSuggestions";
import PromptComposer from "./sidebar/PromptComposer";
import StylesPanel from "./sidebar/styles/StylesPanel";
import SelectField from "./sidebar/styles/controls/SelectField";
import StyleField from "./sidebar/styles/controls/StyleField";
import StyleSection from "./sidebar/styles/StyleSection";
import { useAttachments } from "./sidebar/useAttachments";
import { usePromptPlaceholder } from "./sidebar/usePromptPlaceholder";
import type {
  ChangeDecision,
  ConversationMessage,
  SidebarSearchResult,
} from "./sidebar/types";
import { X } from "lucide-react";

type SidebarProps = {
  isOpen: boolean;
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
};

type SidebarTab = "agent" | "layers" | "export" | "styles";

const EXPORT_SCALES = [".5x", "1x", "1.5x", "2x", "3x", "4x"].map(
  (scale) => ({ value: scale, label: scale }),
);
const EXPORT_ORGANIZATIONS = [
  { value: "suffix", label: "Suffix" },
  { value: "folder", label: "Folder" },
];
const EXPORT_COLOR_PROFILES = [
  { value: "srgb", label: "sRGB" },
  { value: "p3", label: "P3" },
];
const EXPORT_FORMATS = ["png", "jpg", "svg"].map((format) => ({
  value: format,
  label: format.toUpperCase(),
}));

export default function Sidebar({
  isOpen,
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
}: SidebarProps) {
  const [activeTab, setActiveTab] = useState<SidebarTab>("agent");
  const [prompt, setPrompt] = useState("");
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [changeDecision, setChangeDecision] = useState<ChangeDecision>(null);
  const [isBlankPanelOpen, setIsBlankPanelOpen] = useState(false);
  const [exportScale, setExportScale] = useState("1x");
  const [exportOrganization, setExportOrganization] = useState("suffix");
  const [exportColorProfile, setExportColorProfile] = useState("srgb");
  const [exportFormat, setExportFormat] = useState("png");
  const [exportFileKey, setExportFileKey] = useState("");
  const exportFileOptions = [
    {
      value: "",
      label: layerItems.length > 0 ? "Select file" : "No files available",
    },
    ...layerItems.map((item) => ({ value: item.key, label: item.title })),
  ];

  const responseTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { attachments, addAttachments, removeAttachment } = useAttachments();

  const isPromptEmpty = prompt.trim().length === 0;
  const showSuggestions =
    messages.length === 0 && isPromptEmpty && attachments.length === 0;

  const { placeholderText, resetPlaceholder } =
    usePromptPlaceholder(isPromptEmpty);

  const handlePromptAction = () => {
    if (isGenerating) {
      if (responseTimeoutRef.current) {
        clearTimeout(responseTimeoutRef.current);
        responseTimeoutRef.current = null;
      }

      setIsGenerating(false);
      return;
    }

    const content = prompt.trim();
    if (!content) return;

    const message: ConversationMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content,
    };

    const exampleResponse: ConversationMessage = {
      id: crypto.randomUUID(),
      role: "assistant",
      content:
        "I’ll create a clean, responsive layout with clear sections and styling that fits your request.",
      isExample: true,
    };

    setMessages((current) => [...current, message]);
    setPrompt("");
    resetPlaceholder();
    setChangeDecision(null);
    setIsGenerating(true);

    responseTimeoutRef.current = setTimeout(() => {
      setMessages((current) => [...current, exampleResponse]);
      setIsGenerating(false);
      responseTimeoutRef.current = null;
    }, 600);
  };

  useEffect(
    () => () => {
      if (responseTimeoutRef.current) {
        clearTimeout(responseTimeoutRef.current);
      }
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
              <ConversationPanel messages={messages} />

              <div className="shrink-0 p-1">
                <PromptSuggestions
                  visible={showSuggestions}
                  onSelect={setPrompt}
                />

                <ChangeReviewBar
                  decision={changeDecision}
                  onDecisionChange={setChangeDecision}
                />

                <PromptComposer
                  prompt={prompt}
                  placeholderText={placeholderText}
                  attachments={attachments}
                  isGenerating={isGenerating}
                  onPromptChange={setPrompt}
                  onResetPlaceholder={resetPlaceholder}
                  onFilesSelected={addAttachments}
                  onRemoveAttachment={removeAttachment}
                  onPromptAction={handlePromptAction}
                  onOpenPanel={() => setIsBlankPanelOpen(true)}
                />
              </div>
            </>
          ))}

        {/* Styles */}
        {activeTab === "styles" && <StylesPanel />}

        {/* Export */}
        {activeTab === "export" && (
          <div className="flex flex-1 flex-col overflow-y-auto px-2 py-1 text-[10px] font-semibold">
            <StyleSection title="">
              <StyleField label="Select file">
                <div className="w-34">
                  <SelectField
                    label="Select file"
                    value={exportFileKey}
                    options={exportFileOptions}
                    onChange={setExportFileKey}
                    disabled={layerItems.length === 0}
                  />
                </div>
              </StyleField>
              <div className="grid w-full grid-cols-[auto_minmax(0,1fr)] items-start gap-2">
                <div className="flex w-34 flex-col gap-2">
                  <span className="pt-1 text-[10px] font-semibold text-white/60">
                    Configure
                  </span>
                </div>
                <div className="grid min-w-0 grid-cols-2 gap-2">
                  <SelectField
                    label="Export organization"
                    value={exportOrganization}
                    options={EXPORT_ORGANIZATIONS}
                    onChange={setExportOrganization}
                  />
                  <SelectField
                    label="Export scale"
                    value={exportScale}
                    options={EXPORT_SCALES}
                    onChange={setExportScale}
                  />
                  <SelectField
                    label="Export color profile"
                    value={exportColorProfile}
                    options={EXPORT_COLOR_PROFILES}
                    onChange={setExportColorProfile}
                  />
                  <SelectField
                    label="Export format"
                    value={exportFormat}
                    options={EXPORT_FORMATS}
                    onChange={setExportFormat}
                  />
                </div>
              </div>
              <button
                type="button"
                className="h-7 w-full rounded bg-white/10 font-semibold text-white transition-colors hover:bg-white/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white/60"
              >
                Export
              </button>
            </StyleSection>
          </div>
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
