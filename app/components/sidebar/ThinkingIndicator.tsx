"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  Brain,
  ChevronRight,
  Eye,
  FileSearch,
  LoaderCircle,
  PenLine,
  RotateCcw,
  Square,
  Wrench,
  X,
} from "lucide-react";
import type { AgentStep, RunStatus, StepKind } from "./agent-types";

type ThinkingIndicatorProps = {
  modelLabel: string;
  runId: string | null;
  status: RunStatus;
  steps: AgentStep[];
  error?: string;
  onStop?: () => void;
  onRetry: () => void;
  canRetry: boolean;
};

const ICONS: Record<StepKind, typeof Brain> = {
  context: FileSearch,
  thinking: Brain,
  tool: Wrench,
  response: PenLine,
  preview: Eye,
};

const FOCUS =
  "rounded focus-visible:outline focus-visible:outline-1 focus-visible:outline-white/60";

function formatDuration(ms: number) {
  const s = Math.max(0, ms) / 1000;
  if (s < 10) return `${s.toFixed(1)}s`;
  if (s < 60) return `${Math.floor(s)}s`;
  return `${Math.floor(s / 60)}m ${Math.floor(s % 60)}s`;
}



export function ThinkingIndicator({
  modelLabel,
  runId,
  status,
  steps,
  error,
  onStop,
  onRetry,
  canRetry,
}: ThinkingIndicatorProps) {
  const running = status === "running";
  // null means "follow the run": open while working, closed when done.
  const [userOpen, setUserOpen] = useState<{
    runId: string | null;
    open: boolean;
  } | null>(null);
  const open =
    userOpen?.runId === runId ? userOpen.open : status !== "done";
  const [now, setNow] = useState(() => Date.now());
  const panelId = useId();

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(id);
  }, [running]);

  if (status === "idle") return null;

  const start = steps[0]?.startedAt ?? now;
  const end = running
    ? now
    : Math.max(start, ...steps.map((s) => s.endedAt ?? start));
  const elapsed = formatDuration(end - start);
  const current = [...steps].reverse().find((s) => s.status === "running");

  const heading = running
    ? (current?.title ?? `Starting ${modelLabel}`)
    : status === "done"
      ? `Worked for ${elapsed}`
      : status === "stopped"
        ? `Stopped after ${elapsed}`
        : `Failed after ${elapsed}`;

  return (
    <section
      aria-label="AI activity"
      className="w-full text-[11px] leading-4 text-white/70"
    >
      <span role="status" className="sr-only">
        {running ? heading : `${heading}. ${error ?? ""}`}
      </span>

      <div className="flex  items-center gap-2">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setUserOpen({ runId, open: !open })}
          className={`flex min-w-0 flex-1 items-center gap-1 py-1 text-left font-semibold font-mono hover:text-white ${FOCUS}`}
        >
          <ChevronRight
            size={12}
            aria-hidden="true"
            className={`shrink-0 transition-transform motion-reduce:transition-none ${open ? "rotate-90" : ""}`}
          />
          <span
            className={`truncate ${running ? "animate-pulse motion-reduce:animate-none" : ""}`}
          >
            {heading}
          </span>
        </button>

        {running && (
          <>
            <span aria-hidden="true" className="tabular-nums font-sans text-white/35">
              {elapsed}
            </span>
            {onStop && (
              <button
                type="button"
                onClick={onStop}
                aria-label="Stop generating"
                className={`p-1 text-white/50 hover:text-white ${FOCUS}`}
              >
                <Square size={9} fill="currentColor" aria-hidden="true" />
              </button>
            )}
          </>
        )}
      </div>

      <div id={panelId} hidden={!open}>
        <ol className="mt-1 font-mono font-semibold">
          {steps.map((step, index) => (
            <StepRow
              key={step.id}
              step={step}
              now={now}
              isLast={index === steps.length - 1}
            />
          ))}
        </ol>
      </div>

      {error && (
        <div className="ml-6 mt-2 flex flex-col gap-1">
          <div
            role="alert"
            className="break-words rounded bg-red-700 px-2 py-1 text-xs font-semibold text-white shadow-lg"
          >
            {error}
          </div>
          <button
            type="button"
            aria-label="Retry failed request"
            title="Retry"
            disabled={!canRetry}
            onClick={onRetry}
            className="self-end rounded p-1 text-xs font-semibold text-white/70 hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-1 focus-visible:outline-white disabled:cursor-not-allowed disabled:opacity-30"
          >
            <RotateCcw size={12} aria-hidden="true" />
          </button>
        </div>
      )}
    </section>
  );
}

function StepRow({
  step,
  now,
  isLast,
}: {
  step: AgentStep;
  now: number;
  isLast: boolean;
}) {
  const running = step.status === "running";
  const [userOpen, setUserOpen] = useState<boolean | null>(null);
  // Thinking is shown live, then folds away. Tool detail stays closed until asked.
  const open = userOpen ?? (running && step.kind === "thinking");
  const scrollRef = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);
  const detailId = useId();
  const hasContent = step.content.length > 0;
  const Icon = ICONS[step.kind];

  // Follow new text, unless the person has scrolled up to read.
  useEffect(() => {
    const el = scrollRef.current;
    if (el && stickToBottom.current) el.scrollTop = el.scrollHeight;
  }, [step.content, open]);

  return (
    <li className="relative flex gap-2 pb-2 last:pb-0">
      {!isLast && (
        <span
          aria-hidden="true"
          className="absolute bottom-0 left-[7px] top-4 w-px bg-white/10"
        />
      )}

      <span
        aria-hidden="true"
        className="flex h-4 w-[15px] shrink-0 items-center justify-center"
      >
        {running ? (
          <LoaderCircle
            size={12}
            className="animate-spin motion-reduce:animate-none"
          />
        ) : step.status === "error" ? (
          <X size={12} className="text-red-300" />
        ) : step.status === "stopped" ? (
          <Square size={8} className="text-white/40" />
        ) : (
          <Icon size={12} className="text-white/45" />
        )}
      </span>

      <div className="min-w-0 flex-1">
        <button
          type="button"
          disabled={!hasContent}
          aria-expanded={hasContent ? open : undefined}
          aria-controls={hasContent ? detailId : undefined}
          onClick={() => setUserOpen(!open)}
          className={`flex w-full items-center gap-1.5 text-left ${running ? "text-white/90" : "text-white/55"} enabled:hover:text-white ${FOCUS}`}
        >
          <span className="min-w-0 break-words">{step.title}</span>
          {hasContent && (
            <ChevronRight
              size={10}
              aria-hidden="true"
              className={`shrink-0 ${open ? "rotate-90" : ""}`}
            />
          )}
          <span className="ml-auto flex font-sans  shrink-0 items-center gap-1 tabular-nums text-white/30">

            {formatDuration((step.endedAt ?? now) - step.startedAt)}
          </span>
        </button>

        {hasContent && open && (
          <div
            id={detailId}
            ref={scrollRef}
            tabIndex={0}
            onScroll={(e) => {
              const el = e.currentTarget;
              stickToBottom.current =
                el.scrollHeight - el.scrollTop - el.clientHeight < 24;
            }}
            className={`mt-1 max-h-40 overflow-y-auto whitespace-pre-wrap break-words border-l border-white/10 pl-2 text-white/50 ${
              step.kind === "tool" ? "font-mono text-[10px]" : ""
            } ${FOCUS}`}
          >
            {step.content}
          </div>
        )}
      </div>
    </li>
  );
}
