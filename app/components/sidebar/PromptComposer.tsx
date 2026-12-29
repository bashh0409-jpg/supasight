import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowUp, CircleStop, LoaderCircle, Square, X } from "lucide-react";
import type { Attachment } from "./types";
import { useVoiceInput } from "./use-voice-input";
import { MAX_AGENT_PROMPT_LENGTH } from "@/lib/ai/agent-request";
import {
  AI_MODELS,
  AUTO_MODEL_ID,
  isAiModelSelectionId,
  type AiModelId,
  type AiModelSelectionId,
} from "@/lib/ai/models";
import { appendTranscript } from "@/lib/ai/voice";

type PromptComposerProps = {
  prompt: string;
  placeholderText: string;
  attachments: Attachment[];
  isGenerating: boolean;
  isApplyingChanges: boolean;
  conversationReady: boolean;
  isEditingMessage: boolean;
  selectedModelId: AiModelSelectionId;
  allowedModelIds?: AiModelId[];
  onModelChange: (modelId: AiModelSelectionId) => void;
  onPromptChange: (value: string) => void;
  onResetPlaceholder: () => void;
  onFilesSelected: (files: File[]) => void;
  onRemoveAttachment: (id: string) => void;
  onPromptAction: () => void;
  onOpenPanel: () => void;
};

export default function PromptComposer({
  prompt,
  placeholderText,
  attachments,
  isGenerating,
  isApplyingChanges,
  conversationReady,
  isEditingMessage,
  selectedModelId,
  allowedModelIds,
  onModelChange,
  onPromptChange,
  onResetPlaceholder,
  onFilesSelected,
  onRemoveAttachment,
  onPromptAction,
  onOpenPanel,
}: PromptComposerProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const promptRef = useRef<HTMLTextAreaElement>(null);
  const voiceDisabled = isEditingMessage || !conversationReady;
  const voice = useVoiceInput((text) => {
    onPromptChange(appendTranscript(prompt, text, MAX_AGENT_PROMPT_LENGTH));
    promptRef.current?.focus();
  }, voiceDisabled);
  const isRecording = voice.status === "recording";
  const isTranscribing = voice.status === "transcribing";
  const voiceActive = voice.status !== "idle";

  const [hasPromptAbove, setHasPromptAbove] = useState(false);
  const [hasPromptBelow, setHasPromptBelow] = useState(false);

  const updatePromptFades = useCallback(() => {
    const textarea = promptRef.current;
    if (!textarea) return;
    setHasPromptAbove(textarea.scrollTop > 1);
    setHasPromptBelow(
      textarea.scrollTop + textarea.clientHeight < textarea.scrollHeight - 1,
    );
  }, []);

  const resizePrompt = useCallback(() => {
    const textarea = promptRef.current;
    if (!textarea) return;
    const scrollTop = textarea.scrollTop;
    textarea.style.height = "auto";
    textarea.style.height = `${textarea.scrollHeight}px`;
    textarea.scrollTop = scrollTop;
    updatePromptFades();
  }, [updatePromptFades]);

  useLayoutEffect(resizePrompt, [prompt, resizePrompt]);

  useEffect(() => {
    const container = promptRef.current?.parentElement;
    if (!container) return;
    let width = container.clientWidth;
    const observer = new ResizeObserver(() => {
      if (container.clientWidth === width) return;
      width = container.clientWidth;
      resizePrompt();
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [resizePrompt]);

  return (
    <div
      className="rounded-lg border font-semibold border-white/10 bg-[#444] p-2"
      onKeyDown={(event) => {
        if (event.key === "Escape" && voiceActive) {
          event.stopPropagation();
          voice.cancel();
        }
      }}
    >
      <label htmlFor="agent-prompt" className="sr-only">
        Message the agent
      </label>
      <input
        ref={fileInputRef}
        type="file"
        multiple
        disabled={isEditingMessage || !conversationReady}
        accept="image/jpeg,image/png,image/webp,image/gif,text/plain,text/markdown,text/csv,application/json,.txt,.md,.csv,.json"
        className="hidden"
        onChange={(event) => {
          const files = Array.from(event.currentTarget.files ?? []);
          if (files.length > 0) onFilesSelected(files);
          event.currentTarget.value = "";
        }}
      />
      {attachments.length > 0 && (
        <div className="mb-1 flex max-w-full gap-1 overflow-x-auto">
          {attachments.map((attachment) => (
            <div
              key={attachment.id}
              className="inline-flex max-w-[130px] shrink-0 items-center gap-1 overflow-hidden rounded border border-dashed border-white/10 bg-[#444] px-0.5 py-0.5 font-mono text-[10px] font-semibold leading-4 text-white/70 transition-colors hover:bg-white/10 hover:text-white"
            >
              {attachment.previewUrl ? (
                <span
                  aria-hidden="true"
                  className="h-4 w-4 shrink-0 rounded bg-cover bg-center"
                  style={{
                    backgroundImage: `url("${attachment.previewUrl}")`,
                  }}
                />
              ) : (
                <span className="h-3 w-3 shrink-0 rounded-[2px] bg-white" />
              )}
              
              <span
                className="min-w-0 flex-1 truncate"
                title={attachment.file.name}
              >
                {attachment.file.name}
              </span>
              <button
                type="button"
                aria-label={`Remove ${attachment.file.name}`}
                className="shrink-0  rounded-xs p-0.5 text-white/50 transition-colors hover:bg-white/10 hover:text-white"
                onClick={() => onRemoveAttachment(attachment.id)}
              >
                <X size={12} />
              </button>
            </div>
          ))}
        </div>
      )}
      <div className="relative">
        <textarea
          ref={promptRef}
          id="agent-prompt"
          rows={3}
          value={prompt}
          disabled={isEditingMessage || !conversationReady}
          onScroll={updatePromptFades}
          onChange={(event) => {
            const value = event.target.value;
            onPromptChange(value);
            if (value.trim().length === 0) onResetPlaceholder();
          }}
          placeholder={
            isEditingMessage
              ? "Edit the message in its bubble above"
              : placeholderText
          }
          className="block max-h-40 min-h-15 w-full resize-none overflow-y-auto bg-transparent p-1 text-xs text-white outline-none placeholder:text-transparent"
        />
        {hasPromptAbove && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-5 bg-gradient-to-b from-[#444] via-[#444]/70 to-transparent"
          />
        )}
        {hasPromptBelow && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-5 bg-gradient-to-t from-[#444] via-[#444]/70 to-transparent"
          />
        )}
        {prompt.trim().length === 0 && (
          <span
            id="agent-prompt-placeholder"
            aria-hidden="true"
            className="pointer-events-none absolute left-1 right-2 top-1 overflow-hidden text-ellipsis whitespace-nowrap text-xs text-white/40"
          >
            {isEditingMessage
              ? "Edit the message in its bubble above"
              : placeholderText}
          </span>
        )}
      </div>
      {voice.error && (
        <div
          role="alert"
          className="mb-1 flex items-start gap-1 rounded bg-red-700 px-2 py-1 text-[10px] leading-3 text-white"
        >
          <span className="min-w-0 flex-1">{voice.error}</span>
          <button
            type="button"
            aria-label="Dismiss voice input error"
            onClick={voice.dismissError}
            className="shrink-0 rounded-xs hover:bg-white/20"
          >
            <X size={11} />
          </button>
        </div>
      )}
      <div className="flex items-center justify-between  pt-">
        <div className="flex min-w-0 items-center gap-1">
          <button
            type="button"
            aria-label="Attach files"
            onClick={() => fileInputRef.current?.click()}
            disabled={isEditingMessage || !conversationReady}
            className="flex h-5 w-5 items-center justify-center rounded-md text-white transition-colors hover:bg-white/35 disabled:cursor-not-allowed disabled:opacity-30"
          >
            <svg
              width="70%"
              height="70%"
              viewBox="0 0 24 24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M12 5V19M5 12H19"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>{" "}
          <button
            type="button"
            aria-label={
              isRecording
                ? "Stop recording"
                : isTranscribing
                  ? "Transcribing voice"
                  : "Record voice"
            }
            title={
              isRecording
                ? "Stop recording"
                : isTranscribing
                  ? "Transcribing voice"
                  : "Record voice"
            }
            aria-pressed={isRecording}
            onClick={voice.toggle}
            disabled={voiceDisabled || isTranscribing || voice.status === "starting"}
            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md transition-colors disabled:cursor-not-allowed ${
              isRecording
                ? "bg-red-500/30 text-red-300 hover:bg-red-500/45"
                : isTranscribing
                  ? "text-white/70"
                  : "text-white hover:bg-white/35 disabled:opacity-30"
            }`}
          >
            {isRecording ? (
              <Square size={9} fill="currentColor" />
            ) : isTranscribing ? (
              <LoaderCircle size={13} className="animate-spin" />
            ) : (
              <svg
                width="70%"
                height="70%"
                viewBox="0 0 24 24"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  d="M19 10V12C19 15.866 15.866 19 12 19M5 10V12C5 15.866 8.13401 19 12 19M12 19V22M8 22H16M12 15C10.3431 15 9 13.6569 9 12V5C9 3.34315 10.3431 2 12 2C13.6569 2 15 3.34315 15 5V12C15 13.6569 13.6569 15 12 15Z"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            )}
          </button>
          {voiceActive && (
            <div className="flex min-w-0 items-center gap-1.5 pl-1 text-[10px] text-white/70">
              {isRecording && (
                <>
                  <span aria-hidden="true" className="flex h-4 items-center gap-[2px]">
                    {voice.levels.map((level, index) => (
                      <span
                        key={index}
                        className="w-[2px] rounded-full bg-white/80"
                        style={{ height: 2 + level * 14 }}
                      />
                    ))}
                  </span>
                  <span className="tabular-nums">
                    {Math.floor(voice.seconds / 60)}:
                    {String(voice.seconds % 60).padStart(2, "0")}
                  </span>
                </>
              )}
              <span role="status" className={isRecording ? "sr-only" : "truncate"}>
                {isRecording
                  ? "Recording"
                  : isTranscribing
                    ? "Wait…"
                    : "Starting…"}
              </span>
              <button
                type="button"
                aria-label="Cancel voice input"
                title="Cancel"
                onClick={voice.cancel}
                className="flex h-4 w-4 shrink-0 items-center justify-center rounded-xs text-white/50 hover:bg-white/10 hover:text-white"
              >
                <X size={11} />
              </button>
            </div>
          )}
        </div>
        <div className="flex shrink-0 gap-1">
          {" "}
          <label className="sr-only" htmlFor="agent-model">
            AI model
          </label>
          <select
            id="agent-model"
            aria-label="AI model"
            value={selectedModelId}
            onChange={(event) => {
              if (isAiModelSelectionId(event.target.value)) {
                onModelChange(event.target.value);
              }
            }}
            disabled={
              isGenerating || isEditingMessage || !conversationReady
            }
          className="h-5 min-w-0 max-w-15 cursor-pointer appearance-none truncate rounded bg-transparent px-1 text-[10px] text-white outline-none hover:bg-white/10 disabled:cursor-default disabled:opacity-50">
            <option value={AUTO_MODEL_ID} className="bg-[#333] text-white">
              Auto
            </option>
            {AI_MODELS.map((model) => {
              const allowed =
                !allowedModelIds || allowedModelIds.includes(model.id);
              return (
                <option
                  key={model.id}
                  value={model.id}
                  disabled={!allowed}
                  className="bg-[#333]  text-white"
                >
                  {allowed ? model.label : `${model.label} · Pro`}
                </option>
              );
            })}
          </select>
          <button
            type="button"
            title="Open blank panel"
            onClick={onOpenPanel}
            className="flex hidden h-5 w-5 items-center justify-center rounded-md hover:bg-white/20 text-white transition-colors hover:bg-white/35"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              width="15"
              height="15"
              fill="currentColor"
              aria-hidden="true"
              focusable="false"
            >
              <path d="M6.91 2.7392C9.80078 0.969243 13.9717 1.35552 17.1473 3.77631C22.8618 7.73425 23.2306 15.5477 21.8416 19.0664C20.1895 23.2492 4.78934 23.4776 2.53793 19.5771C0.541324 16.1178 1.5082 11.7396 4.26645 9.37495C3.69241 6.96567 4.60658 4.0691 6.91 2.7392ZM11.7225 7.58002C10.9173 7.58002 10.2645 8.23284 10.2645 9.03803V11.7763C10.2645 12.5815 10.9173 13.2343 11.7225 13.2343H11.867C12.6722 13.2343 13.325 12.5815 13.325 11.7763V9.03803C13.325 8.23284 12.6722 7.58002 11.867 7.58002H11.7225ZM16.9959 7.67866C16.2455 7.67869 15.6375 8.2876 15.6375 9.03803V11.7831C15.6375 12.5336 16.2455 13.1425 16.9959 13.1425C17.7464 13.1425 18.3543 12.5336 18.3543 11.7831V9.03803C18.3543 8.28758 17.7464 7.67866 16.9959 7.67866Z" />
            </svg>
          </button>
          <button
            type="button"
            aria-label={isGenerating ? "Stop generation" : "Send prompt"}
            aria-pressed={isGenerating}
            disabled={
              !conversationReady ||
              isApplyingChanges ||
              (isEditingMessage && !isGenerating) ||
              (voiceActive && !isGenerating) ||
              (!prompt.trim() && attachments.length === 0 && !isGenerating)
            }
            className={`flex h-5 w-5 items-center justify-center rounded-md transition-colors ${
              isGenerating
                ? "bg-emerald-500/20 text-emerald-300 hover:bg-red-500/35 hover:text-red-300"
                : prompt.trim() || attachments.length > 0
                  ? "bg-white/20 text-white hover:bg-white/35"
                  : "cursor-not-allowed bg-white/10 text-white/30"
            }`}
            onClick={onPromptAction}
          >
            {isGenerating ? <CircleStop size={13} /> : <ArrowUp size={13} />}
          </button>
        </div>
      </div>
    </div>
  );
}
