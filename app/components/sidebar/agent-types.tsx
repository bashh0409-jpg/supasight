import type { AgentResponse } from "@/lib/ai/types";

export type StepKind = "context" | "thinking" | "tool" | "response" | "preview";
export type StepStatus = "running" | "done" | "error" | "stopped";
export type RunStatus = "idle" | "running" | "done" | "error" | "stopped";

export type AgentStep = {
  id: string;
  kind: StepKind;
  title: string;
  /** Provider summaries, tool details, or response text streamed during a step. */
  content: string;
  status: StepStatus;
  startedAt: number;
  endedAt?: number;
};

/** One JSON object per line, sent by your API route. */
export type AgentEvent =
  | { type: "step_start"; id: string; kind: StepKind; title: string }
  | { type: "delta"; id: string; text: string }
  | { type: "step_end"; id: string; ok?: boolean; title?: string }
  | { type: "result"; data: AgentResponse }
  | { type: "done" }
  | { type: "error"; message: string };
