import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import ReactMarkdown from "react-markdown";
import {
  Check,
  Copy,
  History,
  Pencil,
  RotateCcw,
} from "lucide-react";
import type { ConversationMessage } from "./types";
import { ThinkingIndicator } from "./ThinkingIndicator";
import type { AgentStep, RunStatus } from "./agent-types";
import AgentQuestionForm from "./AgentQuestionForm";
import EmptyConversation from "./EmptyConversation";
import MessageAttachments from "./MessageAttachments";
import { formatAgentQuestions, getUserAttachments } from "./agent-response";
import type { AgentAttachment } from "@/lib/ai/types";
import { formatDate } from "@/lib/format-date";
import { useSmoothScroll } from "./use-smooth-scroll";

function getDayLabel(createdAt: string) {
  const day = new Date(createdAt).toDateString();
  const today = new Date();
  if (day === today.toDateString()) return "Today";
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (day === yesterday.toDateString()) return "Yesterday";
  return formatDate(createdAt, { fallback: "" });
}

type ConversationPanelProps = {
  messages: ConversationMessage[];
  conversationReady: boolean;
  runId: string | null;
  status: RunStatus;
  steps: AgentStep[];
  error?: string;
  onStop: () => void;
  modelLabel: string;
  canEditMessages: boolean;
  canRetryMessages: boolean;
  canResendEditedMessage: boolean;
  canRestoreCheckpoints: boolean;
  editingMessageId: string | null;
  editingDraft: string;
  editingAttachments: AgentAttachment[];
  onRemoveEditingAttachment: (attachment: AgentAttachment) => void;
  onEditMessage: (messageId: string) => void;
  onEditDraftChange: (value: string) => void;
  onCancelEditMessage: () => void;
  onResendEditedMessage: (messageId: string, content: string) => void;
  onRetryMessage: (messageId: string) => void;
  onRetryFailedRun: () => void;
  onRestoreCheckpoint: (checkpointId: string) => Promise<void>;
  canAnswerQuestions: boolean;
  onAnswerQuestions: (messageId: string, reply: string) => void;
  footer?: ReactNode;
};

export default function ConversationPanel({
  messages,
  conversationReady,
  runId,
  status,
  steps,
  error,
  onStop,
  modelLabel,
  canEditMessages,
  canRetryMessages,
  canResendEditedMessage,
  canRestoreCheckpoints,
  editingMessageId,
  editingDraft,
  editingAttachments,
  onRemoveEditingAttachment,
  onEditMessage,
  onEditDraftChange,
  onCancelEditMessage,
  onResendEditedMessage,
  onRetryMessage,
  onRetryFailedRun,
  onRestoreCheckpoint,
  canAnswerQuestions,
  onAnswerQuestions,
  footer,
}: ConversationPanelProps) {
  const [hasConversationContentAbove, setHasConversationContentAbove] =
    useState(false);
  const [hasConversationOverflow, setHasConversationOverflow] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState<{
    messageId: string;
    status: "copied" | "failed";
  } | null>(null);
  const [restoringCheckpointMessageId, setRestoringCheckpointMessageId] =
    useState<string | null>(null);
  const [checkpointRestoreError, setCheckpointRestoreError] = useState<{
    messageId: string;
    text: string;
  } | null>(null);
  const conversationRef = useRef<HTMLDivElement>(null);
  const conversationContentRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const editingTextAreaRef = useRef<HTMLTextAreaElement>(null);
  const editingTextMeasureRef = useRef<HTMLSpanElement>(null);
  const isGenerating = status === "running";
  useSmoothScroll(conversationRef);

  const resizeEditingTextArea = useCallback(() => {
    const textarea = editingTextAreaRef.current;
    const textMeasure = editingTextMeasureRef.current;
    const conversationContent = conversationContentRef.current;
    if (!textarea || !textMeasure || !conversationContent) return;

    const maxWidth = Math.max(
      24,
      conversationContent.clientWidth * 0.85 - 16,
    );
    const textWidth = textMeasure.getBoundingClientRect().width;
    const width = Math.ceil(Math.min(maxWidth, Math.max(24, textWidth + 4)));
    textarea.style.width = `${width}px`;
    textarea.style.height = "auto";
    const contentHeight = textarea.scrollHeight;
    const styles = window.getComputedStyle(textarea);
    const fontSize = Number.parseFloat(styles.fontSize) || 12;
    const lineHeight =
      Number.parseFloat(styles.lineHeight) || fontSize * 1.25;
    const verticalPadding =
      (Number.parseFloat(styles.paddingTop) || 0) +
      (Number.parseFloat(styles.paddingBottom) || 0);
    const maxHeight = Math.ceil(lineHeight * 16 + verticalPadding);
    textarea.style.height = `${Math.min(contentHeight, maxHeight)}px`;
    textarea.style.overflowY =
      contentHeight > maxHeight ? "auto" : "hidden";
  }, []);

  useLayoutEffect(() => {
    resizeEditingTextArea();
  }, [editingMessageId, editingDraft, resizeEditingTextArea]);

  useEffect(() => {
    if (!editingMessageId || !conversationContentRef.current) return;
    const observer = new ResizeObserver(resizeEditingTextArea);
    observer.observe(conversationContentRef.current);
    return () => observer.disconnect();
  }, [editingMessageId, resizeEditingTextArea]);

  useEffect(() => {
    if (!copyFeedback) return;
    const timeout = window.setTimeout(() => setCopyFeedback(null), 2000);
    return () => window.clearTimeout(timeout);
  }, [copyFeedback]);

  async function copyMessage(message: ConversationMessage) {
    try {
      if (!navigator.clipboard) throw new Error("Clipboard access is unavailable.");
      const questions = message.questions?.length
        ? `\n\n${formatAgentQuestions(message.questions)}`
        : "";
      await navigator.clipboard.writeText(`${message.content}${questions}`);
      setCopyFeedback({ messageId: message.id, status: "copied" });
    } catch {
      setCopyFeedback({ messageId: message.id, status: "failed" });
    }
  }

  async function restoreCheckpoint(message: ConversationMessage) {
    if (!message.checkpointId || restoringCheckpointMessageId) return;
    setRestoringCheckpointMessageId(message.id);
    setCheckpointRestoreError(null);
    try {
      await onRestoreCheckpoint(message.checkpointId);
    } catch (error) {
      setCheckpointRestoreError({
        messageId: message.id,
        text:
          error instanceof Error
            ? error.message
            : "Could not restore this canvas checkpoint.",
      });
    } finally {
      setRestoringCheckpointMessageId(null);
    }
  }

  const updateConversationFades = useCallback(
    (conversation: HTMLDivElement) => {
      setHasConversationContentAbove(conversation.scrollTop > 1);
      setHasConversationOverflow(
        conversation.scrollTop + conversation.clientHeight <
          conversation.scrollHeight - 1,
      );
    },
    [],
  );

  const retryableMessageIds = new Set<string>();
  let latestUserMessageCanRetry = false;
  // The first message sent on each day, with the date to show above it.
  const dayLabels = new Map<string, string>();
  let currentDay: string | null = null;
  for (const message of messages) {
    if (message.createdAt) {
      const day = new Date(message.createdAt).toDateString();
      if (day !== currentDay) {
        dayLabels.set(message.id, getDayLabel(message.createdAt));
        currentDay = day;
      }
    }
    if (message.role === "user") {
      latestUserMessageCanRetry = Boolean(message.request);
      if (latestUserMessageCanRetry) retryableMessageIds.add(message.id);
    } else if (latestUserMessageCanRetry) {
      retryableMessageIds.add(message.id);
    }
  }

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end",
    });
  }, [messages, isGenerating, footer]);

  useEffect(() => {
    const conversation = conversationRef.current;
    const content = conversationContentRef.current;
    if (!conversation || !content) return;

    const resizeObserver = new ResizeObserver(() =>
      updateConversationFades(conversation),
    );
    resizeObserver.observe(content);

    return () => resizeObserver.disconnect();
  }, [messages.length, isGenerating, updateConversationFades]);

  return (
    <div className="relative flex min-h-0 flex-1">
      <div
        ref={conversationRef}
        role="log"
        aria-label="Conversation"
        className="h-full min-h-0 w-full overflow-y-auto px-2 py-3"
        onScroll={(event) => updateConversationFades(event.currentTarget)}
      >
        <div
          ref={conversationContentRef}
          className="flex min-h-full flex-col gap-3"
        >
          {conversationReady && messages.length === 0 && status === "idle" && (
            <EmptyConversation />
          )}
          {messages.map((message, index) => {
            const feedback =
              copyFeedback?.messageId === message.id
                ? copyFeedback.status
                : null;
            const isEditing = editingMessageId === message.id;
            const canResend =
              canResendEditedMessage &&
              (editingDraft.trim().length > 0 ||
                getUserAttachments(editingAttachments).length > 0);
            return (
              <div
                key={message.id}
                className={`group flex w-full flex-col ${
                  message.role === "user" ? "items-end" : "items-start"
                }`}
              >
                {dayLabels.has(message.id) && (
                  <time
                    dateTime={message.createdAt}
                    className="w-full pb-3 text-center text-[10px] font-semibold text-white/40"
                  >
                    {dayLabels.get(message.id)}
                  </time>
                )}
                {message.role === "user" && (
                  <MessageAttachments
                    attachments={
                      isEditing
                        ? editingAttachments
                        : message.request?.attachments
                    }
                    pendingAttachments={message.attachments}
                    onRemove={isEditing ? onRemoveEditingAttachment : undefined}
                    removeDisabled={!canResendEditedMessage}
                  />
                )}
                <div
                  className={`rounded-xl ${
                    message.role === "user"
                      ? "max-w-[85%] min-w-0 px-2 py-1 font-semibold bg-[#4b4b4b] text-white"
                      : "w-full min-w-0 font-semibold text-white/90"
                  }`}
                >
                  {isEditing ? (
                    <div className="relative w-fit max-w-full">
                      <span
                        ref={editingTextMeasureRef}
                        aria-hidden="true"
                        className="pointer-events-none invisible absolute left-0 top-0 w-max whitespace-pre font-semibold text-xs leading-tight"
                      >
                        {editingDraft || " "}
                      </span>
                      <textarea
                        ref={editingTextAreaRef}
                        aria-label="Edit your message"
                        autoFocus
                        cols={1}
                        rows={1}
                        value={editingDraft}
                        disabled={!canResendEditedMessage}
                        className="block min-h-0 min-w-0 max-w-full resize-none overflow-hidden bg-transparent py- text-xs font-semibold leading-tight text-white outline-none [overflow-wrap:anywhere] disabled:opacity-70"
                        onChange={(event) =>
                          onEditDraftChange(event.currentTarget.value)
                        }
                        onKeyDown={(event) => {
                          if (
                            (event.metaKey || event.ctrlKey) &&
                            event.key === "Enter" &&
                            canResend
                          ) {
                            onResendEditedMessage(message.id, editingDraft);
                          } else if (event.key === "Escape") {
                            onCancelEditMessage();
                          }
                        }}
                      />
                    </div>
                  ) : message.role === "assistant" ? (
                    <div className="min-w-0 break-words text-xs leading-4 [overflow-wrap:anywhere]">
                      <ReactMarkdown
                        components={{
                          p: ({ children }) => (
                            <p className="mb-2 last:mb-0">{children}</p>
                          ),
                          ul: ({ children }) => (
                            <ul className="my-2 list-disc space-y-1 pl-5">
                              {children}
                            </ul>
                          ),
                          ol: ({ children }) => (
                            <ol className="my-2 list-decimal space-y-1 pl-5">
                              {children}
                            </ol>
                          ),
                          li: ({ children }) => (
                            <li className="pl-0.5">{children}</li>
                          ),
                          h1: ({ children }) => (
                            <h1 className="mb-2 text-sm font-semibold">
                              {children}
                            </h1>
                          ),
                          h2: ({ children }) => (
                            <h2 className="mb-2 text-xs font-semibold">
                              {children}
                            </h2>
                          ),
                          h3: ({ children }) => (
                            <h3 className="mb-1 font-semibold">{children}</h3>
                          ),
                          pre: ({ children }) => (
                            <pre className="my-2 overflow-x-auto rounded bg-black/20 p-2">
                              {children}
                            </pre>
                          ),
                          code: ({ children, className, node, ...props }) => (
                            <code
                              {...props}
                              className={`rounded-sm mx-0.5 border border-amber-400/20 bg-amber-400/10 px-0.5 font-mono text-[0.875em] text-amber-300 ${className ?? ""}`}
                            >
                              {children}
                            </code>
                          ),
                        }}
                      >
                        {message.content}
                      </ReactMarkdown>
                      {message.questions &&
                        message.questions.length > 0 &&
                        index === messages.length - 1 &&
                        !isGenerating && (
                          <AgentQuestionForm
                            questions={message.questions}
                            disabled={!canAnswerQuestions}
                            onSubmit={(reply) => onAnswerQuestions(message.id, reply)}
                          />
                        )}
                    </div>
                  ) : (
                    <p className="whitespace-pre-wrap break-words text-xs leading-tight [overflow-wrap:anywhere]">
                      {message.content}
                    </p>
                  )}
                </div>
                <div
                  className={`flex items-center gap-1 pt-0.5 text-white/45 ${
                    message.role === "user" ? "justify-end" : "justify-start"
                  }`}
                >
                  <button
                    type="button"
                    aria-label={
                      feedback === "copied" ? "Copied" : "Copy message"
                    }
                    title={
                      feedback === "failed" ? "Copy failed" : "Copy message"
                    }
                    className="rounded p-1 transition-colors hover:bg-white/10 hover:text-white"
                    onClick={() => void copyMessage(message)}
                  >
                    {feedback === "copied" ? (
                      <Check size={12} aria-hidden="true" />
                    ) : (
                      <Copy size={12} aria-hidden="true" />
                    )}
                  </button>
                  {message.role === "user" ? (
                    isEditing ? (
                      <>
                        <button
                          type="button"
                          aria-label="Cancel editing message"
                          title="Cancel"
                          disabled={!canResendEditedMessage}
                          className="rounded font-semibold text-white px-1.5 py-0.5 text-[10px] transition-colors hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
                          onClick={onCancelEditMessage}
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          aria-label="Resend edited message"
                          title="Resend"
                          disabled={!canResend}
                          className="rounded bg-white/15 font-semibold px-1.5 py-0.5 text-[10px] text-white transition-colors hover:bg-white/25 disabled:cursor-not-allowed disabled:opacity-30"
                          onClick={() =>
                            onResendEditedMessage(message.id, editingDraft)
                          }
                        >
                          Save
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          aria-label="Edit and resend message"
                          title="Edit and resend"
                          disabled={!canEditMessages}
                          className="rounded p-1 transition-colors hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
                          onClick={() => onEditMessage(message.id)}
                        >
                          <Pencil size={12} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label="Retry message"
                          title="Retry message"
                          disabled={
                            !canRetryMessages ||
                            !retryableMessageIds.has(message.id)
                          }
                          className="rounded p-1 transition-colors hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
                          onClick={() => onRetryMessage(message.id)}
                        >
                          <RotateCcw size={12} aria-hidden="true" />
                        </button>
                      </>
                    )
                  ) : (
                    <button
                      type="button"
                      aria-label="Retry response"
                      title="Retry response"
                      disabled={
                        !canRetryMessages ||
                        !retryableMessageIds.has(message.id)
                      }
                      className="rounded p-1 transition-colors hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
                      onClick={() => onRetryMessage(message.id)}
                    >
                      <RotateCcw size={12} aria-hidden="true" />
                    </button>
                  )}
                  {message.role === "assistant" && message.checkpointId && (
                    <button
                      type="button"
                      aria-label="Restore canvas checkpoint"
                      title="Restore checkpoint"
                      disabled={
                        !canRestoreCheckpoints ||
                        restoringCheckpointMessageId !== null
                      }
                      className="rounded p-1 transition-colors hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
                      onClick={() => {
                        if (
                          !window.confirm(
                            "Restore the entire canvas to before this AI change? Later edits will be discarded.",
                          )
                        ) {
                          return;
                        }
                        setCheckpointRestoreError(null);
                        void restoreCheckpoint(message);
                      }}
                    >
                      <History size={12} aria-hidden="true" />
                    </button>
                  )}
                  {checkpointRestoreError?.messageId === message.id && (
                    <span role="alert" className="text-[9px] text-red-300">
                      {checkpointRestoreError.text}
                    </span>
                  )}
                  {feedback === "failed" && (
                    <span role="alert" className="text-[9px] text-red-300">
                      Copy failed
                    </span>
                  )}
                </div>
              </div>
            );
          })}
          {status !== "idle" && (
            <ThinkingIndicator
              modelLabel={modelLabel}
              runId={runId}
              status={status}
              steps={steps}
              error={error}
              onStop={onStop}
              onRetry={onRetryFailedRun}
              canRetry={canRetryMessages}
            />
          )}
          {footer ? <div className="mt-auto">{footer}</div> : null}
          <div ref={messagesEndRef} />
        </div>
      </div>
      {hasConversationContentAbove && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-[1] h-8 bg-gradient-to-b from-[#333] via-[#333]/70 to-transparent"
        />
      )}
      {hasConversationOverflow && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-[1] h-8 bg-gradient-to-t from-[#333] via-[#333]/70 to-transparent"
        />
      )}
    </div>
  );
}
