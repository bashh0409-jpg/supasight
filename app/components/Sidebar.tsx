"use client";

import { useEffect, useRef, useState } from "react";
import ChangeReviewBar from "./sidebar/ChangeReviewBar";
import ConversationPanel from "./sidebar/ConversationPanel";
import PromptSuggestions from "./sidebar/PromptSuggestions";
import PromptComposer from "./sidebar/PromptComposer";
import { useAttachments } from "./sidebar/useAttachments";
import { usePromptPlaceholder } from "./sidebar/usePromptPlaceholder";
import type { ChangeDecision, ConversationMessage } from "./sidebar/types";
import {
  Film,
  Globe,
  Image as ImageIcon,
  Scan,
  Search,
  X,
} from "lucide-react";

type SidebarSearchResult = {
  key: string;
  category: "Image" | "Video" | "Link" | "Shape";
  title: string;
  detail: string;
};

type SidebarProps = {
  isOpen: boolean;
  rulersVisible: boolean;
  searchQuery: string;
  onSearchQueryChange: (query: string) => void;
  searchResults: SidebarSearchResult[];
  onSelectSearchResult: (key: string) => void;
};

type SidebarTab = "agent" | "layers" | "export" | "styles";

export default function Sidebar({
  isOpen,
  rulersVisible,
  searchQuery,
  onSearchQueryChange,
  searchResults,
  onSelectSearchResult,
}: SidebarProps) {
  const [activeTab, setActiveTab] = useState<SidebarTab>("agent");
  const [prompt, setPrompt] = useState("");
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [changeDecision, setChangeDecision] = useState<ChangeDecision>(null);
  const [isBlankPanelOpen, setIsBlankPanelOpen] = useState(false);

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
        {activeTab === "styles" && (
          <div className="flex flex-col flex-1 items-center justify-center px-3 py-2 text-center text-[10px] font-semibold">
            Style controls go here.
           
       
            
          </div>
        )}

        {/* Export */}
        {activeTab === "export" && (
          <div className="flex flex-1 items-center justify-center px-3 py-2 text-center text-[10px] font-semibold">
            Export panel will appear here.
          </div>
        )}

        {/* Layers */}
        {activeTab === "layers" && (
          <div className="flex min-h-0 flex-1 flex-col gap-2 p-2">
            <div className="flex w-full items-center gap-2 rounded-md bg-white/10 px-2 focus-within:border-white/30">
              <Search size={16} className="shrink-0 text-white/60" />
              <input
                type="text"
                aria-label="Search canvas layers"
                placeholder="Search files, links, shapes"
                value={searchQuery}
                onChange={(event) => onSearchQueryChange(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Escape") {
                    event.stopPropagation();
                    onSearchQueryChange("");
                  } else if (event.key === "Enter" && searchResults[0]) {
                    event.preventDefault();
                    onSelectSearchResult(searchResults[0].key);
                  }
                }}
                className="h-8 min-w-0 flex-1 bg-transparent text-sm font-medium text-white outline-none placeholder:text-white/50"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Clear search"
                  className="shrink-0 cursor-pointer text-white/60 hover:text-white"
                  onClick={() => onSearchQueryChange("")}
                >
                  <X size={14} />
                </button>
              )}
            </div>
            <div
              aria-live="polite"
              className="min-h-0 flex-1 overflow-y-auto rounded-md p-1"
            >
              {!searchQuery.trim() ? (
                <p className="flex h-full items-center justify-center px-3 py-2 text-center text-[10px] font-semibold text-white/60">
                  Search this canvas by filename, source URL, link, or shape.
                </p>
              ) : searchResults.length === 0 ? (
                <p className="px-3 py-4 text-center text-xs text-white/60">
                  No results found.
                </p>
              ) : (
                <>
                  <p className="px-2 py-1 text-[11px] font-semibold text-white/50">
                    {searchResults.length > 50
                      ? `Showing the first 50 of ${searchResults.length} results`
                      : `${searchResults.length} ${searchResults.length === 1 ? "result" : "results"}`}
                  </p>
                  <div
                    role="group"
                    aria-label="Canvas search results"
                    className="flex flex-col gap-1"
                  >
                    {searchResults.slice(0, 50).map((result) => (
                      <button
                        key={result.key}
                        type="button"
                        aria-label={`Focus ${result.category}: ${result.title}`}
                        className="flex w-full min-w-0 items-center gap-1 rounded-md px-2 py-2 text-left transition hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white/60"
                        onClick={() => onSelectSearchResult(result.key)}
                      >
                        {result.category === "Link" ? (
                          <Globe
                            aria-hidden="true"
                            size={13}
                            className="shrink-0 text-white/60"
                          />
                        ) : result.category === "Video" ? (
                          <Film
                            aria-hidden="true"
                            size={13}
                            className="shrink-0"
                          />
                        ) : result.category === "Image" ? (
                          <ImageIcon
                            aria-hidden="true"
                            size={13}
                            className="shrink-0"
                          />
                        ) : (
                          <Scan
                            aria-hidden="true"
                            size={13}
                            className="shrink-0"
                          />
                        )}
                        <span className="block min-w-0 flex-1 truncate text-[10px] font-semibold uppercase text-white">
                          {result.title}
                        </span>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
