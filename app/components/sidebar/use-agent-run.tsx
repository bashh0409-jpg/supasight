"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { AgentResponse } from "@/lib/ai/types";
import type {
  AgentEvent,
  AgentStep,
  RunStatus,
  StepKind,
} from "./agent-types";

type RunState = {
  runId: string | null;
  status: RunStatus;
  steps: AgentStep[];
  error?: string;
};
type ProgressEvent = Exclude<AgentEvent, { type: "result" }>;
const STEP_KINDS: StepKind[] = [
  "context",
  "thinking",
  "tool",
  "response",
  "preview",
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isAgentResponse(value: unknown): value is AgentResponse {
  return (
    isRecord(value) &&
    typeof value.message === "string" &&
    Array.isArray(value.changes) &&
    (value.generatedImages === undefined ||
      (Array.isArray(value.generatedImages) &&
        value.generatedImages.every(
          (image) =>
            isRecord(image) &&
            typeof image.sourceKey === "string" &&
            typeof image.fileName === "string" &&
            typeof image.mediaType === "string" &&
            typeof image.data === "string",
        ))) &&
    (value.questions === undefined || Array.isArray(value.questions)) &&
    value.changes.every(
      (change) =>
        isRecord(change) &&
        typeof change.targetKey === "string" &&
        typeof change.targetName === "string" &&
        typeof change.rationale === "string" &&
        ["x", "y", "width", "height"].every(
          (key) =>
            change[key] === undefined ||
            (typeof change[key] === "number" &&
              Number.isFinite(change[key])),
        ) &&
        (change.fill === undefined || typeof change.fill === "string"),
    )
  );
}

function isStepKind(value: unknown): value is StepKind {
  return typeof value === "string" && STEP_KINDS.some((kind) => kind === value);
}

function parseAgentEvent(line: string): AgentEvent {
  const value: unknown = JSON.parse(line);
  if (!isRecord(value) || typeof value.type !== "string") {
    throw new Error("The agent returned an invalid progress event.");
  }
  if (value.type === "step_start") {
    if (
      typeof value.id !== "string" ||
      typeof value.title !== "string" ||
      !isStepKind(value.kind)
    ) {
      throw new Error("The agent returned an invalid progress event.");
    }
    return {
      type: "step_start",
      id: value.id,
      kind: value.kind,
      title: value.title,
    };
  }
  if (value.type === "delta") {
    if (typeof value.id !== "string" || typeof value.text !== "string") {
      throw new Error("The agent returned an invalid progress event.");
    }
    return { type: "delta", id: value.id, text: value.text };
  }
  if (value.type === "step_end") {
    if (
      typeof value.id !== "string" ||
      (value.ok !== undefined && typeof value.ok !== "boolean") ||
      (value.title !== undefined && typeof value.title !== "string")
    ) {
      throw new Error("The agent returned an invalid progress event.");
    }
    return {
      type: "step_end",
      id: value.id,
      ...(typeof value.ok === "boolean" ? { ok: value.ok } : {}),
      ...(typeof value.title === "string" ? { title: value.title } : {}),
    };
  }
  if (value.type === "result") {
    if (!isAgentResponse(value.data)) {
      throw new Error("The agent returned an invalid result.");
    }
    return { type: "result", data: value.data };
  }
  if (value.type === "done") return { type: "done" };
  if (value.type === "error" && typeof value.message === "string") {
    return { type: "error", message: value.message };
  }
  throw new Error("The agent returned an unknown progress event.");
}

/** Ends every step that is still running. */
function settle(steps: AgentStep[], status: "done" | "error" | "stopped") {
  const endedAt = Date.now();
  return steps.map((s) =>
    s.status === "running" ? { ...s, status, endedAt } : s,
  );
}

function reduce(state: RunState, event: ProgressEvent): RunState {
  switch (event.type) {
    case "step_start": {
      const { id, kind, title } = event;
      return {
        ...state,
        steps: [
          ...state.steps,
          {
            id,
            kind,
            title,
            content: "",
            status: "running",
            startedAt: Date.now(),
          },
        ],
      };
    }
    case "delta":
      return {
        ...state,
        steps: state.steps.map((s) =>
          s.id === event.id ? { ...s, content: s.content + event.text } : s,
        ),
      };
    case "step_end":
      return {
        ...state,
        steps: state.steps.map((s) =>
          s.id === event.id
            ? {
                ...s,
                title: event.title ?? s.title,
                status: event.ok === false ? "error" : "done",
                endedAt: Date.now(),
              }
            : s,
        ),
      };
    case "done":
      return { ...state, status: "done", steps: settle(state.steps, "done") };
    case "error":
      return {
        ...state,
        status: "error",
        error: event.message,
        steps: settle(state.steps, "error"),
      };
  }
}

export function useAgentRun(endpoint: string) {
  const [run, setRun] = useState<RunState>({
    runId: null,
    status: "idle",
    steps: [],
  });
  const controllerRef = useRef<AbortController | null>(null);

  const stop = useCallback(() => {
    controllerRef.current?.abort();
    controllerRef.current = null;
    setRun((r) =>
      r.status === "running"
        ? { ...r, status: "stopped", steps: settle(r.steps, "stopped") }
        : r,
    );
  }, []);

  const start = useCallback(
    async (
      body: unknown,
      onResult: (data: AgentResponse) => void | Promise<void>,
    ): Promise<boolean> => {
      controllerRef.current?.abort();
      const controller = new AbortController();
      controllerRef.current = controller;
      setRun({ runId: crypto.randomUUID(), status: "running", steps: [] });

      // Ignore anything arriving from a run that was stopped or replaced.
      const isCurrentRun = () =>
        controllerRef.current === controller && !controller.signal.aborted;
      const apply = (event: ProgressEvent) => {
        if (!isCurrentRun()) return;
        setRun((r) => reduce(r, event));
      };

      let receivedResult = false;
      let succeeded = false;
      let terminal = false;
      try {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
          signal: controller.signal,
        });
        if (!res.ok) {
          const responseText = await res.text();
          const firstLine = responseText.split(/\r?\n/, 1)[0] ?? "";
          let responseEvent: AgentEvent | null = null;
          try {
            responseEvent = parseAgentEvent(firstLine);
          } catch {
            responseEvent = null;
          }
          if (responseEvent?.type === "error") {
            terminal = true;
            apply(responseEvent);
            return false;
          }
          throw new Error(`Request failed (${res.status}). Try again.`);
        }
        if (!res.body) {
          throw new Error("The agent did not return a progress stream.");
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        const handle = async (line: string) => {
          if (!line.trim()) return;
          const event = parseAgentEvent(line);
          if (!isCurrentRun() || terminal) return;
          if (event.type === "result") {
            if (receivedResult) {
              throw new Error("The agent returned more than one result.");
            }
            receivedResult = true;
            if (
              event.data.changes.length > 0 ||
              event.data.generatedImages?.length
            ) {
              const id = `preview-${crypto.randomUUID()}`;
              apply({
                type: "step_start",
                id,
                kind: "preview",
                title: "Previewing proposed canvas changes",
              });
              try {
                await onResult(event.data);
                apply({ type: "step_end", id });
              } catch (error) {
                apply({ type: "step_end", id, ok: false });
                throw error;
              }
            } else {
              await onResult(event.data);
            }
            return;
          }
          if (event.type === "done") {
            if (!receivedResult) {
              throw new Error("The agent finished without returning a result.");
            }
            succeeded = true;
            terminal = true;
          } else if (event.type === "error") {
            terminal = true;
          }
          apply(event);
        };

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";
          for (const line of lines) await handle(line);
        }
        buffer += decoder.decode();
        if (buffer.trim()) await handle(buffer);

        if (!terminal) {
          throw new Error("The connection closed before the response finished.");
        }
      } catch (err) {
        if (isCurrentRun()) {
          apply({
            type: "error",
            message:
              err instanceof Error
                ? err.message
                : "The agent run could not be completed.",
          });
        }
      } finally {
        if (controllerRef.current === controller) {
          controllerRef.current = null;
        }
      }
      return succeeded && !controller.signal.aborted;
    },
    [endpoint],
  );

  useEffect(() => () => controllerRef.current?.abort(), []);

  return { ...run, start, stop };
}
