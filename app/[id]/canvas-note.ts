import {
  CANVAS_NOTE_PADDING,
  CANVAS_NOTE_TEXT_COLOR,
  type CanvasNoteShape,
} from "@/lib/canvas-drawing";
import {
  DEFAULT_CANVAS_TEXT_TYPOGRAPHY,
  normalizeCanvasTextRuns,
  normalizeCanvasTextTypography,
  type CanvasTextRun,
  type CanvasTextShape,
  type CanvasTextTypography,
} from "./canvas-text";

export const DEFAULT_CANVAS_NOTE_TYPOGRAPHY: CanvasTextTypography = {
  ...DEFAULT_CANVAS_TEXT_TYPOGRAPHY,
  color: CANVAS_NOTE_TEXT_COLOR,
  fontSize: 12,
  lineHeight: 1.375,
  lineHeightUnit: "em",
};

export function getCanvasNoteTypography(note: CanvasNoteShape): CanvasTextTypography {
  const typography = normalizeCanvasTextTypography(
    note.typography ?? {},
    DEFAULT_CANVAS_NOTE_TYPOGRAPHY,
  );
  return typography.color === null ? { ...typography, color: CANVAS_NOTE_TEXT_COLOR } : typography;
}

export function getCanvasNotePadding(note: CanvasNoteShape) {
  return Math.max(0, Math.min(CANVAS_NOTE_PADDING, (Math.min(note.width, note.height) - 1) / 2));
}

// The note's text as a text layer sized to the padded area.
export function getCanvasNoteTextShape(note: CanvasNoteShape): CanvasTextShape {
  const padding = getCanvasNotePadding(note) * 2;
  return {
    ...getCanvasNoteTypography(note),
    id: note.id,
    kind: "Text",
    x: note.x,
    y: note.y,
    text: note.text,
    width: Math.max(1, note.width - padding),
    height: Math.max(1, note.height - padding),
    autoHeight: false,
    ...(note.runs?.length ? { runs: note.runs } : {}),
  };
}

export function withCanvasNoteText<T extends CanvasNoteShape>(
  note: T,
  text: string,
  runs: CanvasTextRun[],
  typography?: CanvasTextTypography,
): T {
  const next: T = { ...note, text };
  if (typography) next.typography = typography;
  if (runs.length > 0) next.runs = runs;
  else delete next.runs;
  return next;
}

export function normalizeCanvasNoteTypography(
  note: CanvasNoteShape,
  source: Record<string, unknown>,
): CanvasNoteShape {
  const stored =
    typeof source.typography === "object" && source.typography !== null
      ? (source.typography as Partial<CanvasTextTypography>)
      : undefined;
  const typography = getCanvasNoteTypography({ ...note, typography: stored });
  const runs = normalizeCanvasTextRuns(source.runs, note.text.length, typography);
  return withCanvasNoteText(note, note.text, runs, stored ? typography : undefined);
}
