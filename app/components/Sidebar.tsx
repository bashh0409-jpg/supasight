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

export default function Sidebar({ isOpen }: SidebarProps) {
  const [activeTab, setActiveTab] = useState<"agent" | "styles">("agent");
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

  return (
    <aside
      id="canvas-sidebar"
      className={`absolute bottom-20 left-0 top-16 z-[1] flex w-80 px-6 text-white transition-transform duration-300 ease-out ${
        isOpen ? "translate-x-0" : "-translate-x-full pointer-events-none"
      }`}
    >
      <div className="flex h-full w-full flex-col overflow-hidden rounded-lg bg-[#333] p-1">
        <div className="flex w-full shrink-0 items-center justify-between p-2 font-mono text-xs font-semibold uppercase text-[#999]">
          <div className="flex gap-2">
            <button
              type="button"
              aria-pressed={activeTab === "agent"}
              className={`flex h-6 items-center justify-center rounded px-2 transition-colors ${
                activeTab === "agent"
                  ? "bg-white/10 text-white"
                  : "hover:bg-white/10 hover:text-white"
              }`}
              onClick={() => setActiveTab("agent")}
            >
              Agent
            </button>
            <button
              type="button"
              aria-pressed={activeTab === "styles"}
              className={`flex h-6 items-center justify-center rounded px-2 transition-colors ${
                activeTab === "styles"
                  ? "bg-white/10 text-white"
                  : "hover:bg-white/10 hover:text-white"
              }`}
              onClick={() => setActiveTab("styles")}
            >
              Styles
            </button>
          </div>
        </div>
        {activeTab === "agent" ? (
          <>
            <ConversationPanel
              messages={messages}
            />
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
        ) : (
          <div className="flex flex-1 font-semibold  items-center justify-center px-3 py-2 text-center text-[10px] ">
            Select an element on the canvas to edit its styles.
          </div>
        )}
      </div>
    </aside>
  );
}
