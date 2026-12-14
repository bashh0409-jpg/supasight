"use client";

import { useEffect, useRef, useState } from "react";
import ChangeReviewBar from "./sidebar/ChangeReviewBar";
import ConversationPanel from "./sidebar/ConversationPanel";
import PromptSuggestions from "./sidebar/PromptSuggestions";
import PromptComposer from "./sidebar/PromptComposer";
import { useAttachments } from "./sidebar/useAttachments";
import { usePromptPlaceholder } from "./sidebar/usePromptPlaceholder";
import type { ChangeDecision, ConversationMessage } from "./sidebar/types";

type SidebarProps = {
  isOpen: boolean;
};

type SidebarTab = "agent" | "styles" | "layers" | "export";

export default function Sidebar({ isOpen }: SidebarProps) {
  const [activeTab, setActiveTab] = useState<SidebarTab>("agent");
  const [prompt, setPrompt] = useState("");
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [changeDecision, setChangeDecision] = useState<ChangeDecision>(null);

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
      className={`absolute bottom-15 left-0 top-15 z-[1] flex w-80 px-2 text-white transition-transform duration-300 ease-out ${
        isOpen ? "translate-x-0" : "-translate-x-full pointer-events-none"
      }`}
    >
      <div className="flex h-full w-full flex-col overflow-hidden rounded-xl bg-[#333] p-1">
        {/* Tab navigation */}
        <div className="flex w-full shrink-0 items-center justify-between p-1 font-mono text-xs font-semibold uppercase tracking-tighter text-[#999]">
          <div className="flex gap-1">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                aria-pressed={activeTab === tab.id}
                className={`flex h-6 items-center justify-center rounded px-2 transition-colors duration-200 ${
                  activeTab === tab.id
                    ? "bg-white/10 text-white"
                    : "hover:bg-white/10 hover:text-white"
                }`}
                onClick={() => setActiveTab(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Agent */}
        {activeTab === "agent" && (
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
              />
            </div>
          </>
        )}

        {/* Styles */}
        {activeTab === "styles" && (
          <div className="flex flex-1 items-center justify-center px-3 py-2 text-center text-[10px] font-semibold">
            Select an element on the canvas to edit its styles.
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
          <div className="flex flex-1 flex-col overflow-y-auto p-2">
            <div className="flex flex-1 items-center justify-center px-3 py-2 text-center text-[10px] font-semibold">
              Your canvas layers will appear here.
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
