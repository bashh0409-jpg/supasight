import type { AgentStep } from "./agent-types";

// The model streams its answer as JSON. Quotes inside the message text are
// escaped, so this only matches the real lists once they hold an entry.
const CANVAS_EDIT_PATTERN = /"(?:changes|actions)"\s*:\s*\[\s*\{/;

/** What the agent is changing on the canvas, or null while it only reads or replies. */
export function getCanvasActivity(steps: AgentStep[]) {
  const step = steps.findLast(
    ({ kind, content }) =>
      kind === "tool" ||
      kind === "preview" ||
      (kind === "response" && CANVAS_EDIT_PATTERN.test(content)),
  );
  if (!step) return null;
  return step.kind === "response" ? "Editing the canvas" : step.title;
}
